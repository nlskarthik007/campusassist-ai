"""Immutable append-only JSONL audit logger with SHA-256 hash chaining."""

from copy import deepcopy
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import threading
from typing import Any, Optional

from backend.config import settings

GENESIS_HASH = "GENESIS"


def _compute_record_hash(record: dict[str, Any]) -> str:
    payload = {k: v for k, v in record.items() if k != "record_hash"}
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


class AuditLogger:
    """Thread-safe append-only audit log persisted as hash-chained JSONL.

    Each appended record includes `prev_hash` and `record_hash` so tampering or
    deletion of historical entries can be detected by `verify_chain()`.
    Swap the JSONL sink for SQLite/Postgres/S3 Object Lock + DLQ in production.
    """

    def __init__(self, log_path: Optional[Path] = None) -> None:
        self._lock = threading.RLock()
        self._log_path: Optional[Path] = log_path
        self._events: list[dict[str, Any]] = []
        self._last_hash: str = GENESIS_HASH
        if self._log_path is not None:
            self._load_existing_locked()

    @property
    def backend_name(self) -> str:
        return "jsonl" if self._log_path is not None else "memory"

    @property
    def log_path(self) -> Optional[Path]:
        return self._log_path

    def _load_existing_locked(self) -> None:
        self._events.clear()
        self._last_hash = GENESIS_HASH
        if self._log_path is None or not self._log_path.exists():
            return
        with self._log_path.open("r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                record = json.loads(line)
                self._events.append(record)
                self._last_hash = record.get("record_hash", self._last_hash)

    def reconfigure_path(self, log_path: Optional[Path]) -> None:
        """Redirect persistence to a different file (used by test fixtures)."""
        with self._lock:
            self._log_path = log_path
            self._load_existing_locked()

    def log_event(
        self,
        *,
        event_type: str,
        campus_id: str,
        trace_id: str,
        status: str,
        details: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        details_copy = deepcopy(details) if details else {}

        doc_ids: list[str] = []
        if "citation_ids" in details_copy and isinstance(details_copy["citation_ids"], list):
            doc_ids = [str(d) for d in details_copy["citation_ids"]]
        elif "doc_id" in details_copy and details_copy["doc_id"]:
            doc_ids = [str(details_copy["doc_id"])]

        cache_hit = details_copy.get("cache_hit")
        if cache_hit is None and event_type == "query_cache_hit":
            cache_hit = True
        latency_ms = details_copy.get("latency_ms")

        with self._lock:
            seq = len(self._events) + 1
            record: dict[str, Any] = {
                "seq": seq,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "event_type": event_type,
                "campus_id": campus_id,
                "trace_id": trace_id,
                "status": status,
                "doc_ids": doc_ids,
                "cache_hit": cache_hit,
                "latency_ms": latency_ms,
                "details": details_copy,
                "prev_hash": self._last_hash,
            }
            record["record_hash"] = _compute_record_hash(record)

            if self._log_path is not None:
                self._log_path.parent.mkdir(parents=True, exist_ok=True)
                with self._log_path.open("a", encoding="utf-8") as fh:
                    fh.write(json.dumps(record, separators=(",", ":"), default=str) + "\n")
                    fh.flush()

            self._events.append(record)
            self._last_hash = record["record_hash"]
            return deepcopy(record)

    def get_events(
        self,
        campus_id: Optional[str] = None,
        limit: Optional[int] = 50,
    ) -> list[dict[str, Any]]:
        """Return immutable audit events in chronological order (latest `limit`)."""
        with self._lock:
            if campus_id is None:
                matched = self._events
            else:
                matched = [
                    event for event in self._events if event.get("campus_id") == campus_id
                ]
            if limit is not None and limit > 0:
                matched = matched[-limit:]
            return [deepcopy(event) for event in matched]

    def verify_chain(self) -> bool:
        """Verify sequential order and SHA-256 hash continuity of every record."""
        with self._lock:
            expected_prev = GENESIS_HASH
            for expected_seq, record in enumerate(self._events, start=1):
                if record.get("seq") != expected_seq:
                    return False
                if record.get("prev_hash") != expected_prev:
                    return False
                expected_hash = _compute_record_hash(record)
                if record.get("record_hash") != expected_hash:
                    return False
                expected_prev = expected_hash
            return True

    def summary(self) -> dict[str, Any]:
        with self._lock:
            return {
                "status": "ok",
                "backend": self.backend_name,
                "events_count": len(self._events),
                "chain_valid": self.verify_chain(),
            }

    def clear(self) -> None:
        """Reset log state (intended ONLY for isolated test fixtures)."""
        with self._lock:
            self._events.clear()
            self._last_hash = GENESIS_HASH
            if self._log_path is not None and self._log_path.exists():
                self._log_path.write_text("", encoding="utf-8")


audit_logger = AuditLogger(log_path=settings.audit_log_path)
