"""Stub document loader and active/date metadata filter."""

import json
from datetime import date
from pathlib import Path
from typing import Any, Optional


def load_json_file(path: str | Path) -> Any:
    """Load JSON data from disk."""
    with Path(path).open("r", encoding="utf-8") as handle:
        return json.load(handle)


def _parse_date(value: Any) -> Optional[date]:
    if value is None or isinstance(value, date):
        return value
    if isinstance(value, str) and value.strip():
        return date.fromisoformat(value.strip())
    return None


def filter_active_docs(
    docs: list[dict[str, Any]],
    campus_id: str,
    today: Optional[date] = None,
) -> list[dict[str, Any]]:
    """Filter circulars by campus_id, is_active=True, and non-expired expiry_date."""
    reference_date = today or date.today()
    active_docs: list[dict[str, Any]] = []
    for doc in docs:
        if doc.get("campus_id") != campus_id:
            continue
        if not doc.get("is_active", False):
            continue
        expiry = _parse_date(doc.get("expiry_date"))
        if expiry is not None and expiry < reference_date:
            continue
        active_docs.append(doc)
    return active_docs
