"""Admin endpoints for managing campus circulars and reading audit events."""

from typing import Any, Optional
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Query

from backend.config import data_store, settings
from backend.core.audit import audit_logger
from backend.core.cache import response_cache
from contracts.schemas import DocToggleRequest

router = APIRouter(prefix="/api/v1/admin", tags=["admin"])


def _validate_campus(campus_id: str) -> None:
    if campus_id not in settings.allowed_campuses:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown or disallowed campus_id: '{campus_id}'",
        )


@router.get("/docs")
def list_docs(
    campus_id: Optional[str] = Query(default=None),
) -> list[dict[str, Any]]:
    """List circulars, optionally filtered by `campus_id`."""
    if campus_id is not None:
        _validate_campus(campus_id)
        return [doc for doc in data_store.docs if doc.get("campus_id") == campus_id]
    return list(data_store.docs)


@router.patch("/docs/{doc_id}")
def toggle_doc_status(doc_id: str, payload: DocToggleRequest) -> dict[str, Any]:
    """Toggle a circular's `is_active` flag and invalidate that campus's cache."""
    _validate_campus(payload.campus_id)

    target_doc = next(
        (
            doc
            for doc in data_store.docs
            if doc.get("doc_id") == doc_id and doc.get("campus_id") == payload.campus_id
        ),
        None,
    )
    if target_doc is None:
        raise HTTPException(
            status_code=404,
            detail=f"Document '{doc_id}' not found for campus '{payload.campus_id}'",
        )

    target_doc["is_active"] = payload.is_active
    invalidated_count = response_cache.invalidate_campus(payload.campus_id)
    trace_id = str(uuid4())

    audit_logger.log_event(
        event_type="admin_doc_toggle",
        campus_id=payload.campus_id,
        trace_id=trace_id,
        status="updated",
        details={
            "doc_id": doc_id,
            "is_active": payload.is_active,
            "invalidated_count": invalidated_count,
            "campus_cache_version": response_cache.get_campus_version(payload.campus_id),
        },
    )

    return {
        "doc": dict(target_doc),
        "cache_invalidated_count": invalidated_count,
        "campus_cache_version": response_cache.get_campus_version(payload.campus_id),
        "trace_id": trace_id,
    }


@router.get("/audit")
def list_audit_events(
    campus_id: Optional[str] = Query(default=None),
) -> list[dict[str, Any]]:
    """Return immutable audit log events, optionally filtered by `campus_id`."""
    if campus_id is not None:
        _validate_campus(campus_id)
    return audit_logger.get_events(campus_id=campus_id)
