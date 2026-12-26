"""Public student query endpoint wired to cache, circuit breaker, AI, and audit."""

import time
from uuid import uuid4

from fastapi import APIRouter, HTTPException

from ai.service import answer_query
from backend.config import data_store, settings
from backend.core.audit import audit_logger
from backend.core.cache import response_cache
from backend.core.circuit_breaker import build_db_fallback_response
from contracts.schemas import QueryRequest, QueryResponse

router = APIRouter(prefix="/api/v1", tags=["query"])


@router.post("/query", response_model=QueryResponse)
def post_query(payload: QueryRequest) -> QueryResponse:
    """Answer a campus query with isolation, caching, guardrails, and fallbacks."""
    if payload.campus_id not in settings.allowed_campuses:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown or disallowed campus_id: '{payload.campus_id}'",
        )

    start = time.perf_counter()
    trace_id = str(uuid4())

    # 1. DB circuit-breaker fallback (never served from or written to cache)
    if payload.simulate_db_down:
        latency_ms = round((time.perf_counter() - start) * 1000, 3)
        response = build_db_fallback_response(
            campus_id=payload.campus_id,
            fallback_links=data_store.fallback_links,
            trace_id=trace_id,
            latency_ms=latency_ms,
        )
        audit_logger.log_event(
            event_type="query_db_fallback",
            campus_id=payload.campus_id,
            trace_id=trace_id,
            status=response.status,
            details={"query": payload.query, "latency_ms": latency_ms},
        )
        return response

    # 2. Version-aware cache lookup (skip cache when simulating LLM outage)
    if not payload.simulate_llm_down:
        cached = response_cache.get(payload.campus_id, payload.query)
        if cached is not None:
            latency_ms = round((time.perf_counter() - start) * 1000, 3)
            cached.cache_hit = True
            cached.latency_ms = latency_ms
            cached.trace_id = trace_id
            audit_logger.log_event(
                event_type="query_cache_hit",
                campus_id=payload.campus_id,
                trace_id=trace_id,
                status=cached.status,
                details={
                    "query": payload.query,
                    "latency_ms": latency_ms,
                    "cache_version": response_cache.get_campus_version(payload.campus_id),
                },
            )
            return cached

    # 3. Call Member 2 AI pipeline
    response = answer_query(
        campus_id=payload.campus_id,
        query=payload.query,
        docs=data_store.docs,
        fallback_links=data_store.fallback_links,
        simulate_llm_down=payload.simulate_llm_down,
    )
    latency_ms = round((time.perf_counter() - start) * 1000, 3)
    response.latency_ms = latency_ms
    response.trace_id = trace_id

    # 4. Cache only non-outage responses
    if not payload.simulate_llm_down and response.status != "fallback_links":
        response_cache.set(payload.campus_id, payload.query, response)

    audit_logger.log_event(
        event_type="query_llm_fallback" if payload.simulate_llm_down else "query_answered",
        campus_id=payload.campus_id,
        trace_id=trace_id,
        status=response.status,
        details={
            "query": payload.query,
            "cache_hit": False,
            "citation_ids": [c.doc_id for c in response.citations],
            "latency_ms": latency_ms,
        },
    )
    return response
