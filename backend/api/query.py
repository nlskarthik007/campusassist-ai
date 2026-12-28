"""Public student query endpoint wired to cache, circuit breaker, AI, and audit."""

import time
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Response

from ai.service import answer_query
from backend.config import data_store, settings
from backend.core.audit import audit_logger
from backend.core.cache import response_cache
from backend.core.circuit_breaker import (
    CircuitBreakerOpenError,
    build_db_fallback_response,
    build_llm_fallback_response,
    llm_circuit_breaker,
    run_with_timeout,
)
from backend.core.rate_limiter import rate_limiter
from contracts.schemas import QueryRequest, QueryResponse

router = APIRouter(prefix="/api/v1", tags=["query"])


def _attach_trace_headers(
    http_response: Response,
    *,
    campus_id: str,
    query_response: QueryResponse,
) -> None:
    http_response.headers["X-Trace-ID"] = query_response.trace_id
    http_response.headers["X-Campus-ID"] = campus_id
    http_response.headers["X-Cache-Hit"] = str(query_response.cache_hit).lower()


@router.post("/query", response_model=QueryResponse)
def post_query(payload: QueryRequest, http_response: Response) -> QueryResponse:
    """Answer a campus query with isolation, caching, guardrails, and fallbacks."""
    if payload.campus_id not in settings.allowed_campuses:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown or disallowed campus_id: '{payload.campus_id}'",
        )

    if not payload.query or not payload.query.strip():
        raise HTTPException(
            status_code=400,
            detail="Query must not be empty.",
        )

    start = time.perf_counter()
    trace_id = str(uuid4())

    # 0. Tenant-scoped rate limiting
    allowed, retry_after = rate_limiter.allow(payload.campus_id)
    if not allowed:
        latency_ms = round((time.perf_counter() - start) * 1000, 3)
        audit_logger.log_event(
            event_type="query_rate_limited",
            campus_id=payload.campus_id,
            trace_id=trace_id,
            status="rate_limited",
            details={
                "query": payload.query,
                "cache_hit": False,
                "latency_ms": latency_ms,
                "retry_after_seconds": retry_after,
            },
        )
        raise HTTPException(
            status_code=429,
            detail=(
                f"Rate limit exceeded for campus '{payload.campus_id}'. "
                f"Retry after {retry_after}s."
            ),
            headers={"Retry-After": str(retry_after), "X-Trace-ID": trace_id},
        )

    fallback_links = data_store.get_fallback_links()

    # 1. DB circuit-breaker fallback (never served from or written to cache)
    if payload.simulate_db_down:
        latency_ms = round((time.perf_counter() - start) * 1000, 3)
        response = build_db_fallback_response(
            campus_id=payload.campus_id,
            fallback_links=fallback_links,
            trace_id=trace_id,
            latency_ms=latency_ms,
        )
        audit_logger.log_event(
            event_type="query_db_fallback",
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
        _attach_trace_headers(
            http_response, campus_id=payload.campus_id, query_response=response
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
                    "cache_hit": True,
                    "citation_ids": [c.doc_id for c in cached.citations],
                    "latency_ms": latency_ms,
                    "cache_version": response_cache.get_campus_version(
                        payload.campus_id
                    ),
                },
            )
            _attach_trace_headers(
                http_response, campus_id=payload.campus_id, query_response=cached
            )
            return cached

    # 3. Call Member 2 AI pipeline guarded by the 2.5s timeout & circuit breaker
    docs_snapshot = data_store.get_docs()
    event_type = "query_llm_fallback" if payload.simulate_llm_down else "query_answered"
    fallback_reason: str | None = None

    try:
        if payload.simulate_llm_down:
            # Explicit chaos toggle bypasses shared breaker failure counting so
            # subsequent healthy requests recover immediately.
            response = run_with_timeout(
                answer_query,
                timeout_seconds=settings.llm_timeout_seconds,
                kwargs={
                    "campus_id": payload.campus_id,
                    "query": payload.query,
                    "docs": docs_snapshot,
                    "fallback_links": fallback_links,
                    "simulate_llm_down": True,
                },
            )
        else:
            response = llm_circuit_breaker.call(
                answer_query,
                timeout_seconds=settings.llm_timeout_seconds,
                campus_id=payload.campus_id,
                query=payload.query,
                docs=docs_snapshot,
                fallback_links=fallback_links,
                simulate_llm_down=False,
            )
    except CircuitBreakerOpenError:
        event_type = "query_llm_circuit_open"
        fallback_reason = "circuit_open"
        response = build_llm_fallback_response(
            campus_id=payload.campus_id,
            fallback_links=fallback_links,
            trace_id=trace_id,
            reason=fallback_reason,
        )
    except TimeoutError:
        event_type = "query_llm_timeout"
        fallback_reason = "timeout"
        response = build_llm_fallback_response(
            campus_id=payload.campus_id,
            fallback_links=fallback_links,
            trace_id=trace_id,
            reason=fallback_reason,
        )
    except Exception:
        event_type = "query_llm_fallback"
        fallback_reason = "provider_error"
        response = build_llm_fallback_response(
            campus_id=payload.campus_id,
            fallback_links=fallback_links,
            trace_id=trace_id,
            reason=fallback_reason,
        )

    latency_ms = round((time.perf_counter() - start) * 1000, 3)
    response.latency_ms = latency_ms
    response.trace_id = trace_id

    # 4. Cache only non-outage, non-fallback responses
    if not payload.simulate_llm_down and response.status != "fallback_links":
        response_cache.set(payload.campus_id, payload.query, response)

    audit_details: dict[str, object] = {
        "query": payload.query,
        "cache_hit": False,
        "citation_ids": [c.doc_id for c in response.citations],
        "latency_ms": latency_ms,
        "cache_version": response_cache.get_campus_version(payload.campus_id),
    }
    if fallback_reason is not None:
        audit_details["fallback_reason"] = fallback_reason

    audit_logger.log_event(
        event_type=event_type,
        campus_id=payload.campus_id,
        trace_id=trace_id,
        status=response.status,
        details=audit_details,
    )
    _attach_trace_headers(
        http_response, campus_id=payload.campus_id, query_response=response
    )
    return response
