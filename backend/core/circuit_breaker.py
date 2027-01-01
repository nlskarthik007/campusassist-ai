"""Circuit breaker and validated static portal fallback helper."""

from datetime import date
from typing import Any
from uuid import uuid4

from ai.service import _resolve_fallback_citations
from contracts.schemas import QueryResponse


def build_db_fallback_response(
    campus_id: str,
    fallback_links: dict[str, list[dict[str, Any]]],
    trace_id: str | None = None,
    latency_ms: float = 0.0,
) -> QueryResponse:
    """Return validated campus fallback links when the document store is down."""

    citations = _resolve_fallback_citations(
        campus_id=campus_id,
        fallback_links=fallback_links,
        active_docs=[],
        today=date.today(),
    )

    return QueryResponse(
        status="fallback_links",
        answer=(
            "The campus document database is temporarily unavailable. "
            "Please refer to the configured campus portal links below."
        ),
        citations=citations,
        cache_hit=False,
        latency_ms=latency_ms,
        trace_id=trace_id or str(uuid4()),
    )
