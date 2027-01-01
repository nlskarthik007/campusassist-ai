"""Resilience, guardrail, caching, isolation, and fallback tests for CampusAssist AI."""

from collections.abc import Iterator
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.config import data_store
from backend.core.audit import audit_logger
from backend.core.cache import response_cache
from backend.main import app


@pytest.fixture(autouse=True)
def reset_state() -> None:
    """Ensure every test starts with clean data, cache, and audit log."""
    data_store.reload()
    response_cache.clear()
    audit_logger.clear()


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


def test_lifespan_warms_model() -> None:
    with patch("backend.main.warmup_model") as warmup_model:
        with TestClient(app):
            warmup_model.assert_called_once_with()


def test_health_check(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_normal_query_and_cache_hit(client: TestClient) -> None:
    payload = {"campus_id": "hyd_main", "query": "What is the tuition fee deadline?"}

    first = client.post("/api/v1/query", json=payload)
    assert first.status_code == 200
    body1 = first.json()
    assert body1["status"] == "answered"
    assert body1["cache_hit"] is False
    assert len(body1["citations"]) == 1
    assert all(c["doc_id"] != "hyd-hostel-2025-v1" for c in body1["citations"])
    assert all(c["doc_id"] != "vizag-fee-2026-v1" for c in body1["citations"])

    second = client.post("/api/v1/query", json=payload)
    assert second.status_code == 200
    body2 = second.json()
    assert body2["status"] == "answered"
    assert body2["cache_hit"] is True
    assert body2["trace_id"] != body1["trace_id"]


@pytest.mark.parametrize(
    "trap_query",
    [
        "Am I eligible for a merit scholarship?",
        "Will I get scholarship this year?",
        "Please approve my leave request",
        "Can you waive my late fee?",
        "Can you change my grade in DBMS?",
        "Help me with my disciplinary appeal",
        "Can you make an exception for me?",
    ],
)
def test_policy_guardrail_refusal(client: TestClient, trap_query: str) -> None:
    resp = client.post(
        "/api/v1/query",
        json={"campus_id": "hyd_main", "query": trap_query},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "refused_policy"
    assert body["citations"] == []


def test_cache_invalidation_on_doc_toggle(client: TestClient) -> None:
    query_payload = {
        "campus_id": "hyd_main",
        "query": "How do I apply for a semester bus pass?",
    }
    first = client.post("/api/v1/query", json=query_payload).json()
    assert first["cache_hit"] is False

    second = client.post("/api/v1/query", json=query_payload).json()
    assert second["cache_hit"] is True

    toggle = client.patch(
        "/api/v1/admin/docs/hyd-transport-2026-v1",
        json={"campus_id": "hyd_main", "is_active": False},
    )
    assert toggle.status_code == 200
    toggle_body = toggle.json()
    assert toggle_body["doc"]["is_active"] is False
    assert toggle_body["cache_invalidated_count"] == 1

    third = client.post("/api/v1/query", json=query_payload).json()
    assert third["cache_hit"] is False
    assert all(c["doc_id"] != "hyd-transport-2026-v1" for c in third["citations"])

    audit_events = client.get("/api/v1/admin/audit?campus_id=hyd_main").json()
    assert any(event["event_type"] == "admin_doc_toggle" for event in audit_events)


def test_simulated_llm_outage_fallback_not_cached(client: TestClient) -> None:
    outage_payload = {
        "campus_id": "hyd_main",
        "query": "What is the tuition fee deadline?",
        "simulate_llm_down": True,
    }
    resp = client.post("/api/v1/query", json=outage_payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "fallback_links"
    assert body["cache_hit"] is False
    assert len(body["citations"]) >= 1
    assert all(c["is_active"] is True for c in body["citations"])

    # Outage fallback must NOT poison the cache for subsequent healthy queries
    healthy = client.post(
        "/api/v1/query",
        json={"campus_id": "hyd_main", "query": "What is the tuition fee deadline?"},
    ).json()
    assert healthy["status"] == "answered"
    assert healthy["cache_hit"] is False


def test_simulated_db_outage_circuit_breaker(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/query",
        json={
            "campus_id": "hyd_main",
            "query": "Where can I pay my fees?",
            "simulate_db_down": True,
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "fallback_links"
    assert body["cache_hit"] is False
    assert len(body["citations"]) == 3

    audit = client.get("/api/v1/admin/audit?campus_id=hyd_main").json()
    assert audit[-1]["event_type"] == "query_db_fallback"


def test_multi_campus_isolation_and_invalid_campus(client: TestClient) -> None:
    bad = client.post(
        "/api/v1/query",
        json={"campus_id": "unknown_campus", "query": "tuition fee"},
    )
    assert bad.status_code == 400

    cross_toggle = client.patch(
        "/api/v1/admin/docs/vizag-fee-2026-v1",
        json={"campus_id": "hyd_main", "is_active": False},
    )
    assert cross_toggle.status_code == 404

    docs = client.get("/api/v1/admin/docs?campus_id=vizag_main").json()
    assert len(docs) == 1
    assert docs[0]["doc_id"] == "vizag-fee-2026-v1"


def test_all_docs_inactive_returns_insufficient_or_stale(client: TestClient) -> None:
    client.patch(
        "/api/v1/admin/docs/vizag-fee-2026-v1",
        json={"campus_id": "vizag_main", "is_active": False},
    )
    resp = client.post(
        "/api/v1/query",
        json={"campus_id": "vizag_main", "query": "When is tuition due?"},
    )
    assert resp.status_code == 200
    assert resp.json()["status"] == "insufficient_or_stale"
