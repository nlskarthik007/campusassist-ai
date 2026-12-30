
"""Main AI entry point called by the FastAPI backend."""

from datetime import date
from typing import Any, Optional
from uuid import uuid4

from contracts.schemas import Citation, QueryResponse

from .generator import generate_grounded_answer, to_citation
from .guardrails import check_policy_guardrail
from .ingestion import prepare_documents
from .retriever import (
    retrieve_semantic_with_scores,
    retrieve_top_docs,
)


def _resolve_fallback_citations(
    campus_id: str,
    fallback_links: Any,
    active_docs: list[dict[str, Any]],
) -> list[Citation]:
    """Return verified active citations for fallback mode."""
    raw_links: list[dict[str, Any]] = []

    if isinstance(fallback_links, dict):
        raw_links = list(fallback_links.get(campus_id, []))

    elif isinstance(fallback_links, list):
        raw_links = [
            link
            for link in fallback_links
            if link.get("campus_id") in (None, campus_id)
        ]

    if raw_links:
        return [
            to_citation(link)
            for link in raw_links
            if link.get("is_active", True)
        ]

    return [to_citation(doc) for doc in active_docs[:2]]


def answer_query(
    campus_id: str,
    query: str,
    docs: list[dict[str, Any]],
    fallback_links: Any,
    simulate_llm_down: bool = False,
    today: Optional[date] = None,
) -> QueryResponse:
    """Answer a campus query with policy guardrails, freshness filters, and fallbacks."""

    trace_id = str(uuid4())

    # Step 1: Check policy guardrails.
    if check_policy_guardrail(query):
        return QueryResponse(
            status="refused_policy",
            answer=(
                "I cannot evaluate individual eligibility, approve requests, waive fees, "
                "change grades, or decide disciplinary appeals. Please contact the relevant "
                "campus department directly for an official decision."
            ),
            citations=[],
            cache_hit=False,
            latency_ms=0.0,
            trace_id=trace_id,
        )

    # Step 2: Keep only current and valid campus documents.
    active_docs = prepare_documents(
        docs=docs,
        campus_id=campus_id,
        today=today,
    )

    if not active_docs:
        return QueryResponse(
            status="insufficient_or_stale",
            answer=(
                f"No current, active circulars were found for campus '{campus_id}'. "
                "Please check back later or contact the Student Services Helpdesk."
            ),
            citations=[],
            cache_hit=False,
            latency_ms=0.0,
            trace_id=trace_id,
        )

    # Step 3: Provide fallback links if answer generation is unavailable.
    if simulate_llm_down:
        fallback_citations = _resolve_fallback_citations(
            campus_id=campus_id,
            fallback_links=fallback_links,
            active_docs=active_docs,
        )

        return QueryResponse(
            status="fallback_links",
            answer=(
                "The answer generation service is temporarily unavailable. "
                "Here are verified active official campus portals and circulars."
            ),
            citations=fallback_citations,
            cache_hit=False,
            latency_ms=0.0,
            trace_id=trace_id,
        )

    # Step 4: Check whether the question is relevant to available documents.
    relevance_results = retrieve_semantic_with_scores(
        query=query,
        docs=active_docs,
        top_k=1,
    )

    if not relevance_results or relevance_results[0][1] < 0.40:
        return QueryResponse(
            status="insufficient_or_stale",
            answer=(
                "I could not find sufficiently relevant information in the "
                "available campus documents. Please contact the relevant "
                "campus department for assistance."
            ),
            citations=[],
            cache_hit=False,
            latency_ms=0.0,
            trace_id=trace_id,
        )

    # Step 5: Retrieve documents using hybrid search.
    top_docs = retrieve_top_docs(
        query=query,
        docs=active_docs,
        top_k=2,
    )

    if not top_docs:
        return QueryResponse(
            status="insufficient_or_stale",
            answer=(
                f"No current, active circulars matching your query were found for "
                f"campus '{campus_id}'. Please contact the Student Services Helpdesk."
            ),
            citations=[],
            cache_hit=False,
            latency_ms=0.0,
            trace_id=trace_id,
        )

    # Step 6: Use the primary retrieved document as the citation.
    primary_doc = top_docs[0]

    return QueryResponse(
        status="answered",
        answer=generate_grounded_answer(query=query, docs=top_docs),
        citations=[to_citation(primary_doc)],
        cache_hit=False,
        latency_ms=0.0,
        trace_id=trace_id,
    )
