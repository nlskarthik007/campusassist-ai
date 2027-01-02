"""FastAPI entry point for CampusAssist AI."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ai.retriever import warmup_model
from backend.api import admin, query
from backend.config import data_store, settings
from backend.core.audit import audit_logger
from backend.core.cache import response_cache
from backend.core.circuit_breaker import db_circuit_breaker, llm_circuit_breaker
from backend.core.rate_limiter import rate_limiter

APP_VERSION = "0.1.0"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Warm up the embedding model before serving requests."""
    warmup_model()
    yield


app = FastAPI(
    title="CampusAssist AI",
    description=(
        "Retrieval-grounded campus assistant with version-aware caching, "
        "policy guardrails, multi-campus isolation, and circuit-breaker link fallbacks."
    ),
    version=APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(query.router)
app.include_router(admin.router)


@app.get("/health", tags=["health"])
def health_check() -> dict[str, Any]:
    """Liveness and component readiness probe."""
    llm_cb = llm_circuit_breaker.status()
    db_cb = db_circuit_breaker.status()
    overall_status = (
        "degraded"
        if llm_cb["state"] == "open" or db_cb["state"] == "open"
        else "ok"
    )
    return {
        "status": overall_status,
        "default_campus_id": settings.default_campus_id,
        "allowed_campuses": sorted(settings.allowed_campuses),
        "components": {
            "api": {
                "status": "ok",
                "version": APP_VERSION,
            },
            "docs_store": data_store.summary(),
            "cache": response_cache.get_stats(),
            "circuit_breaker": {
                "llm": llm_cb,
                "db": db_cb,
            },
            "audit_log": audit_logger.summary(),
            "rate_limiter": rate_limiter.summary(),
        },
    }
