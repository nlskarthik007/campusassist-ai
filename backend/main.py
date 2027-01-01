"""FastAPI entry point for CampusAssist AI."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from ai.retriever import warmup_model
from backend.api import admin, query
from backend.config import settings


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
    version="0.1.0",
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
def health_check() -> dict[str, str]:
    """Liveness probe."""
    return {
        "status": "ok",
        "default_campus_id": settings.default_campus_id,
    }
