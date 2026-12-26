"""Immutable in-memory audit logger for queries, fallbacks, and admin actions."""

from copy import deepcopy
from datetime import datetime, timezone
from typing import Any, Optional


class AuditLogger:
    """Append-only audit log (swap for persistent store/DLQ in production)."""

    def __init__(self) -> None:
        self._events: list[dict[str, Any]] = []

    def log_event(
        self,
        *,
        event_type: str,
        campus_id: str,
        trace_id: str,
        status: str,
        details: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        record: dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "event_type": event_type,
            "campus_id": campus_id,
            "trace_id": trace_id,
            "status": status,
            "details": deepcopy(details) if details else {},
        }
        self._events.append(record)
        return deepcopy(record)

    def get_events(self, campus_id: Optional[str] = None) -> list[dict[str, Any]]:
        if campus_id is None:
            return [deepcopy(event) for event in self._events]
        return [
            deepcopy(event)
            for event in self._events
            if event.get("campus_id") == campus_id
        ]

    def clear(self) -> None:
        self._events.clear()


audit_logger = AuditLogger()
