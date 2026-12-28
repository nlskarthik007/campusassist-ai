"""Environment settings, paths, and multi-campus allow-list."""

import json
import os
import threading
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Optional


ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
RUNTIME_DIR = Path(__file__).resolve().parent / "runtime"


def _get_env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _get_env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return int(raw.strip())


def _get_env_float(name: str, default: float) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return float(raw.strip())


def _get_allowed_campuses() -> frozenset[str]:
    raw = os.getenv("ALLOWED_CAMPUSES", "")
    if raw.strip():
        return frozenset(c.strip() for c in raw.split(",") if c.strip())
    return frozenset({"hyd_main", "vizag_main", "blr_main"})


def _get_audit_log_path() -> Path:
    raw = os.getenv("AUDIT_LOG_PATH", "")
    if raw.strip():
        return Path(raw.strip())
    return RUNTIME_DIR / "audit.jsonl"


@dataclass(frozen=True)
class Settings:
    llm_api_key: str = field(default_factory=lambda: os.getenv("LLM_API_KEY", ""))
    redis_url: str = field(
        default_factory=lambda: os.getenv("REDIS_URL", "redis://localhost:6379/0")
    )
    redis_enabled: bool = field(
        default_factory=lambda: _get_env_bool("REDIS_ENABLED", False)
    )
    default_campus_id: str = field(
        default_factory=lambda: os.getenv("DEFAULT_CAMPUS_ID", "hyd_main")
    )
    allowed_campuses: frozenset[str] = field(default_factory=_get_allowed_campuses)
    cache_ttl_seconds: int = field(
        default_factory=lambda: _get_env_int("CACHE_TTL_SECONDS", 3600)
    )
    cache_max_entries: int = field(
        default_factory=lambda: _get_env_int("CACHE_MAX_ENTRIES", 2000)
    )
    llm_timeout_seconds: float = field(
        default_factory=lambda: _get_env_float("LLM_TIMEOUT_SECONDS", 2.5)
    )
    circuit_breaker_failure_threshold: int = field(
        default_factory=lambda: _get_env_int("CIRCUIT_BREAKER_FAILURE_THRESHOLD", 3)
    )
    circuit_breaker_recovery_seconds: float = field(
        default_factory=lambda: _get_env_float("CIRCUIT_BREAKER_RECOVERY_SECONDS", 30.0)
    )
    rate_limit_rpm: int = field(
        default_factory=lambda: _get_env_int("RATE_LIMIT_RPM", 1200)
    )
    audit_log_path: Path = field(default_factory=_get_audit_log_path)
    sample_docs_path: Path = DATA_DIR / "sample_docs.json"
    fallback_links_path: Path = DATA_DIR / "fallback_links.json"


settings = Settings()


class InMemoryDataStore:
    """Thread-safe circular and fallback link store loaded from `data/` JSON files."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.docs: list[dict[str, Any]] = []
        self.fallback_links: dict[str, list[dict[str, Any]]] = {}
        self.reload()

    def reload(self) -> None:
        loaded_docs = json.loads(settings.sample_docs_path.read_text(encoding="utf-8"))
        loaded_links = json.loads(
            settings.fallback_links_path.read_text(encoding="utf-8")
        )
        with self._lock:
            self.docs = loaded_docs
            self.fallback_links = loaded_links

    def get_docs(self, campus_id: Optional[str] = None) -> list[dict[str, Any]]:
        with self._lock:
            if campus_id is None:
                return [dict(doc) for doc in self.docs]
            return [
                dict(doc) for doc in self.docs if doc.get("campus_id") == campus_id
            ]

    def get_fallback_links(self) -> dict[str, list[dict[str, Any]]]:
        with self._lock:
            return {
                campus: [dict(link) for link in links]
                for campus, links in self.fallback_links.items()
            }

    def set_doc_active(
        self, campus_id: str, doc_id: str, is_active: bool
    ) -> Optional[dict[str, Any]]:
        with self._lock:
            target_doc = next(
                (
                    doc
                    for doc in self.docs
                    if doc.get("doc_id") == doc_id and doc.get("campus_id") == campus_id
                ),
                None,
            )
            if target_doc is None:
                return None
            target_doc["is_active"] = is_active
            return dict(target_doc)

    def summary(self) -> dict[str, Any]:
        with self._lock:
            active_docs = sum(1 for d in self.docs if d.get("is_active", False))
            campuses_with_docs = sorted(
                {str(d.get("campus_id")) for d in self.docs if d.get("campus_id")}
            )
            fallback_count = sum(len(v) for v in self.fallback_links.values())
            return {
                "status": "ok",
                "docs_loaded": len(self.docs),
                "active_docs": active_docs,
                "campuses_with_docs": len(campuses_with_docs),
                "fallback_links_loaded": fallback_count,
            }


data_store = InMemoryDataStore()
