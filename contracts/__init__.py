"""Shared, locked API contracts for CampusAssist AI."""

from .schemas import (
    Citation,
    DocToggleRequest,
    QueryRequest,
    QueryResponse,
    QueryStatus,
)

__all__ = [
    "Citation",
    "DocToggleRequest",
    "QueryRequest",
    "QueryResponse",
    "QueryStatus",
]
