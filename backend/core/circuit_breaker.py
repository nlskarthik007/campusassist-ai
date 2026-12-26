"""Circuit breaker and static verified portal fallback helper."""

from typing import Any
from uuid import uuid4

from contracts.schemas import Citation, QueryResponse


def build_db_fallback_response(
    campus_id: str,
    fallback_links: dict[str, list[dict[str, Any]]],
    trace_id: str | None = None,
    latency_ms: float = 0.0,
) -> QueryResponse:
    """Return a `fallback_links` response when the document store/DB is down."""
    raw_links = fallback_links.get(campus_id, [])
    citations = [
        Citation(
            doc_id=link["doc_id"],
            title=link["title"],
            url=link["url"],
            department=link["department"],
            effective_date=link["effective_date"],
            expiry_date=link.get("expiry_date"),
            version=str(link.get("version", "static")),
            is_active=bool(link.get("is_active", True)),
        )
        for link in raw_links
        if link.get("is_active", True)
    ]
    return QueryResponse(
        status="fallback_links",
        answer=(
            "The campus document database is temporarily unavailable. "
            "Please use these verified official campus portal links instead."
        ),
        citations=citations,
        cache_hit=False,
        latency_ms=latency_ms,
        trace_id=trace_id or str(uuid4()),
    )
