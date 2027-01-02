
"""Main AI entry point called by the FastAPI backend."""

from datetime import date
from typing import Any, Optional
from urllib.parse import urlparse
from uuid import uuid4

from contracts.schemas import Citation, QueryResponse

from .generator import (
    extract_cited_source_ids,
    generate_grounded_answer,
    to_citation,
)
from .guardrails import check_policy_guardrail, classify_policy_request
from .ingestion import _parse_date, chunk_documents, prepare_documents
from .retriever import (
    retrieve_semantic_with_scores,
    retrieve_top_docs,
)


def _requests_another_campus(campus_id: str, query: str) -> bool:
    """Detect when a query explicitly names a campus other than the requested one."""

    campus_aliases = {
        "hyd_main": ("hyderabad", "hyd_main"),
        "vizag_main": ("visakhapatnam", "vizag", "vizag_main"),
        "blr_main": ("bengaluru", "bangalore", "blr_main"),
    }

    normalized_query = " ".join(query.lower().split())

    for other_campus_id, aliases in campus_aliases.items():
        if other_campus_id == campus_id:
            continue

        if any(alias in normalized_query for alias in aliases):
            return True

    return False


def _is_valid_fallback_link(
    link: Any,
    reference_date: date,
) -> bool:
    """Check whether a fallback link is safe and currently valid."""

    if not isinstance(link, dict):
        return False

    required_fields = ("doc_id", "title", "url", "department", "effective_date")

    for field in required_fields:
        value = link.get(field)
        if not isinstance(value, str) or not value.strip():
            return False

    if link.get("is_active") is not True:
        return False

    parsed_url = urlparse(link["url"].strip())

    if parsed_url.scheme != "https" or not parsed_url.netloc:
        return False

    try:
        effective = _parse_date(link.get("effective_date"))
        expiry = _parse_date(link.get("expiry_date"))
    except (TypeError, ValueError):
        return False

    if effective is None or effective > reference_date:
        return False

    if expiry is not None and expiry < reference_date:
        return False

    return True


def _resolve_fallback_citations(
    campus_id: str,
    fallback_links: Any,
    active_docs: list[dict[str, Any]],
    today: Optional[date] = None,
) -> list[Citation]:
    """Return validated, active citations for the requested campus."""

    reference_date = today or date.today()
    raw_links: list[Any] = []

    if isinstance(fallback_links, dict):
        campus_links = fallback_links.get(campus_id, [])
        if isinstance(campus_links, list):
            raw_links = campus_links

    elif isinstance(fallback_links, list):
        raw_links = [
            link
            for link in fallback_links
            if isinstance(link, dict)
            and link.get("campus_id") == campus_id
        ]

    if raw_links:
        valid_citations = []

        for link in raw_links:
            if not _is_valid_fallback_link(link, reference_date):
                continue

            try:
                valid_citations.append(to_citation(link))
            except (KeyError, TypeError, ValueError):
                continue

        return valid_citations

    # If no dedicated fallback links exist, use already-filtered campus docs.
    valid_citations = []

    for doc in active_docs[:2]:
        if not _is_valid_fallback_link(doc, reference_date):
            continue

        try:
            valid_citations.append(to_citation(doc))
        except (KeyError, TypeError, ValueError):
            continue

    return valid_citations


def _resolve_policy_contact_link(
    campus_id: str,
    query: str,
    fallback_links: Any,
    today: Optional[date] = None,
) -> Optional[tuple[str, str]]:
    """Select a configured, validated contact link for a policy refusal."""
    category = classify_policy_request(query)
    preferred_department = (
        "Finance & Accounts"
        if category == "fee_decision"
        else "Student Affairs"
    )
    contacts = _resolve_fallback_citations(
        campus_id=campus_id,
        fallback_links=fallback_links,
        active_docs=[],
        today=today,
    )

    preferred_contact = next(
        (
            contact
            for contact in contacts
            if contact.department == preferred_department
        ),
        None,
    )
    if preferred_contact is not None:
        label = (
            "Finance & Accounts"
            if preferred_department == "Finance & Accounts"
            else "Student Affairs Helpdesk"
        )
        return label, preferred_contact.url

    if preferred_department != "Student Affairs":
        helpdesk = next(
            (
                contact
                for contact in contacts
                if contact.department == "Student Affairs"
            ),
            None,
        )
        if helpdesk is not None:
            return "Student Affairs Helpdesk", helpdesk.url

    return None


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

    # Step 1: Reject questions explicitly asked for another campus.
    if _requests_another_campus(campus_id, query):
        return QueryResponse(
            status="insufficient_or_stale",
            answer=(
                "This question appears to refer to a different campus. "
                "Please contact that campus or submit your question using "
                "the correct campus context."
            ),
            citations=[],
            cache_hit=False,
            latency_ms=0.0,
            trace_id=trace_id,
        )

    # Step 2: Check policy guardrails.
    if check_policy_guardrail(query):
        contact_link = _resolve_policy_contact_link(
            campus_id=campus_id,
            query=query,
            fallback_links=fallback_links,
            today=today,
        )
        if contact_link is not None:
            refusal_answer = (
                "I cannot evaluate individual eligibility, approve requests, waive fees, "
                "change grades, or decide disciplinary appeals. Please contact "
                f"[{contact_link[0]}]({contact_link[1]}) for an official decision."
            )
        else:
            refusal_answer = (
                "I cannot evaluate individual eligibility, approve requests, waive fees, "
                "change grades, or decide disciplinary appeals. Please contact the relevant "
                "department through your campus's official channels; no verified contact "
                "URL is configured."
            )
        return QueryResponse(
            status="refused_policy",
            answer=refusal_answer,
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
            today=today,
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

    document_chunks = chunk_documents(active_docs)

    # Step 4: Check whether the question is relevant to available documents.
    relevance_results = retrieve_semantic_with_scores(
        query=query,
        docs=document_chunks,
        top_k=len(document_chunks),
    )

    if not relevance_results or relevance_results[0][1] < 0.42:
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
        docs=document_chunks,
        top_k=2,
        semantic_results=relevance_results,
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
    answer = generate_grounded_answer(query=query, docs=top_docs)
    cited_source_ids = set(extract_cited_source_ids(answer))
    source_citations = [
        to_citation(doc)
        for doc in top_docs
        if doc.get("doc_id") in cited_source_ids
    ]
    if not source_citations:
        source_citations = [to_citation(top_docs[0])]

    return QueryResponse(
        status="answered",
        answer=answer,
        citations=source_citations,
        cache_hit=False,
        latency_ms=0.0,
        trace_id=trace_id,
    )
