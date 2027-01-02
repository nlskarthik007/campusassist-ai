"""Resilience, guardrail, caching, isolation, audit, rate-limit, and fallback tests."""

from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import time

from collections.abc import Iterator
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from backend.config import data_store
from backend.core.audit import AuditLogger, audit_logger
from backend.core.cache import VersionAwareCache, response_cache
from backend.core.circuit_breaker import (
    CircuitBreaker,
    CircuitBreakerOpenError,
    llm_circuit_breaker,
)
from backend.core.rate_limiter import TenantRateLimiter, rate_limiter
from backend.main import app
from contracts.schemas import QueryResponse


@pytest.fixture(autouse=True)
def reset_state(tmp_path: Path) -> None:
    """Ensure every test starts with clean data, cache, breaker, limiter, and JSONL audit."""
    data_store.reload()
    response_cache.clear()
    llm_circuit_breaker.reset()
    rate_limiter.reset()
    rate_limiter.requests_per_minute = 1200
    audit_logger.reconfigure_path(tmp_path / "audit.jsonl")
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
    body = resp.json()
    assert body["status"] == "ok"
    assert "allowed_campuses" in body
    components = body["components"]
    assert components["api"]["status"] == "ok"
    assert components["docs_store"]["docs_loaded"] >= 1
    assert components["cache"]["entries"] == 0
    assert components["circuit_breaker"]["llm"]["state"] == "closed"
    assert components["circuit_breaker"]["db"]["state"] == "closed"
    assert components["audit_log"]["chain_valid"] is True
    assert components["rate_limiter"]["status"] == "ok"


def test_normal_query_and_cache_hit(client: TestClient) -> None:
    payload = {"campus_id": "hyd_main", "query": "What is the tuition fee deadline?"}

    first = client.post("/api/v1/query", json=payload)
    assert first.status_code == 200
    assert first.headers["X-Cache-Hit"] == "false"
    assert first.headers["X-Campus-ID"] == "hyd_main"
    body1 = first.json()
    assert first.headers["X-Trace-ID"] == body1["trace_id"]
    assert body1["status"] == "answered"
    assert body1["cache_hit"] is False
    assert len(body1["citations"]) == 1
    assert all(c["doc_id"] != "hyd-hostel-2025-v1" for c in body1["citations"])
    assert all(c["doc_id"] != "vizag-fee-2026-v1" for c in body1["citations"])

    # Whitespace/case normalization hits the same versioned cache key
    second = client.post(
        "/api/v1/query",
        json={"campus_id": "hyd_main", "query": "  what is THE tuition   fee deadline? "},
    )
    assert second.status_code == 200
    assert second.headers["X-Cache-Hit"] == "true"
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
    hyd_query = {
        "campus_id": "hyd_main",
        "query": "How do I apply for a semester bus pass?",
    }
    vizag_query = {
        "campus_id": "vizag_main",
        "query": "When is tuition due?",
    }
    first = client.post("/api/v1/query", json=hyd_query).json()
    assert first["cache_hit"] is False
    # Seed a separate campus cache entry to verify tenant-scoped invalidation
    client.post("/api/v1/query", json=vizag_query)

    second = client.post("/api/v1/query", json=hyd_query).json()
    assert second["cache_hit"] is True

    toggle = client.patch(
        "/api/v1/admin/docs/hyd-transport-2026-v1",
        json={"campus_id": "hyd_main", "is_active": False},
    )
    assert toggle.status_code == 200
    toggle_body = toggle.json()
    # Member 1 playbook contract keys
    assert toggle_body["doc_id"] == "hyd-transport-2026-v1"
    assert toggle_body["is_active"] is False
    assert toggle_body["cache_cleared"] == 1
    # Backward-compatible keys
    assert toggle_body["doc"]["is_active"] is False
    assert toggle_body["cache_invalidated_count"] == 1
    assert toggle_body["campus_cache_version"] == 2

    third = client.post("/api/v1/query", json=hyd_query).json()
    assert third["cache_hit"] is False
    assert all(c["doc_id"] != "hyd-transport-2026-v1" for c in third["citations"])

    # vizag_main cache entry must remain intact
    vizag_repeat = client.post("/api/v1/query", json=vizag_query).json()
    assert vizag_repeat["cache_hit"] is True

    audit_events = client.get("/api/v1/admin/audit?campus_id=hyd_main").json()
    assert any(event["event_type"] == "admin_doc_toggle" for event in audit_events)


def test_cache_ttl_and_lru_eviction() -> None:
    now = [100.0]
    cache = VersionAwareCache(
        ttl_seconds=10,
        max_entries=2,
        redis_enabled=False,
        clock=lambda: now[0],
    )
    sample = QueryResponse(
        status="answered",
        answer="ok",
        citations=[],
        cache_hit=False,
        latency_ms=1.0,
        trace_id="t1",
    )
    cache.set("hyd_main", "q1", sample)
    cache.set("hyd_main", "q2", sample)
    # Touch q1 so q2 becomes least recently used
    assert cache.get("hyd_main", "q1") is not None
    cache.set("hyd_main", "q3", sample)
    assert cache.get("hyd_main", "q2") is None
    assert cache.get("hyd_main", "q1") is not None
    assert cache.get("hyd_main", "q3") is not None

    # Advance clock past TTL
    now[0] += 11.0
    assert cache.get("hyd_main", "q1") is None
    stats = cache.get_stats()
    assert stats["evictions"] == 1
    assert stats["expirations"] >= 1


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

    # Outage fallback must NOT poison the cache or trip the shared breaker
    healthy = client.post(
        "/api/v1/query",
        json={"campus_id": "hyd_main", "query": "What is the tuition fee deadline?"},
    ).json()
    assert healthy["status"] == "answered"
    assert healthy["cache_hit"] is False
    assert llm_circuit_breaker.state == "closed"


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
    assert len(audit[-1]["doc_ids"]) == 3
    assert audit[-1]["cache_hit"] is False
    assert audit[-1]["latency_ms"] is not None


def test_circuit_breaker_state_transitions() -> None:
    now = [0.0]
    cb = CircuitBreaker(
        name="test_llm",
        failure_threshold=2,
        recovery_timeout_seconds=10.0,
        timeout_seconds=0.1,
        clock=lambda: now[0],
    )

    def _boom() -> str:
        raise RuntimeError("HTTP 503")

    with pytest.raises(RuntimeError):
        cb.call(_boom)
    assert cb.state == "closed"

    with pytest.raises(RuntimeError):
        cb.call(_boom)
    assert cb.state == "open"

    with pytest.raises(CircuitBreakerOpenError):
        cb.call(lambda: "should-not-run")

    # After recovery window, breaker allows a half-open probe
    now[0] += 10.5
    assert cb.state == "half_open"
    assert cb.call(lambda: "recovered") == "recovered"
    assert cb.state == "closed"


def test_circuit_breaker_timeout_and_api_degraded_health(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def _slow_ai(**kwargs):
        time.sleep(0.25)
        raise AssertionError("Should have timed out before returning")

    monkeypatch.setattr("backend.api.query.answer_query", _slow_ai)
    monkeypatch.setattr(llm_circuit_breaker, "timeout_seconds", 0.05)
    monkeypatch.setattr(
        "backend.api.query.settings",
        type(
            "FastTimeoutSettings",
            (),
            {
                "allowed_campuses": frozenset({"hyd_main", "vizag_main", "blr_main"}),
                "llm_timeout_seconds": 0.05,
            },
        )(),
    )

    for _ in range(llm_circuit_breaker.failure_threshold):
        resp = client.post(
            "/api/v1/query",
            json={"campus_id": "hyd_main", "query": "tuition deadline"},
        )
        assert resp.status_code == 200
        assert resp.json()["status"] == "fallback_links"

    assert llm_circuit_breaker.state == "open"
    assert client.get("/health").json()["status"] == "degraded"

    short_circuit = client.post(
        "/api/v1/query",
        json={"campus_id": "hyd_main", "query": "tuition deadline"},
    )
    assert short_circuit.status_code == 200
    assert short_circuit.json()["status"] == "fallback_links"

    audit = client.get("/api/v1/admin/audit?campus_id=hyd_main").json()
    assert audit[-1]["event_type"] == "query_llm_circuit_open"
    assert any(e["event_type"] == "query_llm_timeout" for e in audit)


def test_audit_jsonl_persistence_hash_chain_and_limit(
    client: TestClient, tmp_path: Path
) -> None:
    for idx in range(5):
        client.post(
            "/api/v1/query",
            json={"campus_id": "hyd_main", "query": f"tuition deadline check {idx}"},
        )

    assert audit_logger.log_path is not None
    assert audit_logger.log_path.exists()
    assert audit_logger.verify_chain() is True

    # Reload from disk into a fresh AuditLogger instance
    reloaded = AuditLogger(log_path=audit_logger.log_path)
    assert len(reloaded.get_events(limit=None)) == 5
    assert reloaded.verify_chain() is True

    limited = client.get("/api/v1/admin/audit?campus_id=hyd_main&limit=2").json()
    assert len(limited) == 2
    assert limited[0]["seq"] == 4
    assert limited[1]["seq"] == 5

    # Tampering with persisted JSONL breaks chain verification
    tampered_path = tmp_path / "tampered.jsonl"
    content = audit_logger.log_path.read_text(encoding="utf-8")
    tampered_path.write_text(content.replace("hyd_main", "vizag_main", 1), encoding="utf-8")
    assert AuditLogger(log_path=tampered_path).verify_chain() is False


def test_tenant_rate_limiter_isolation(client: TestClient) -> None:
    rate_limiter.requests_per_minute = 2
    rate_limiter.reset()

    r1 = client.post(
        "/api/v1/query", json={"campus_id": "hyd_main", "query": "tuition fee"}
    )
    r2 = client.post(
        "/api/v1/query", json={"campus_id": "hyd_main", "query": "bus pass"}
    )
    r3 = client.post(
        "/api/v1/query", json={"campus_id": "hyd_main", "query": "hostel info"}
    )
    assert r1.status_code == 200
    assert r2.status_code == 200
    assert r3.status_code == 429
    assert "Retry-After" in r3.headers

    # Separate campus keeps its own quota
    vizag = client.post(
        "/api/v1/query", json={"campus_id": "vizag_main", "query": "tuition fee"}
    )
    assert vizag.status_code == 200

    audit = client.get("/api/v1/admin/audit?campus_id=hyd_main").json()
    assert audit[-1]["event_type"] == "query_rate_limited"


def test_rate_limiter_unit_window_recovery() -> None:
    now = [0.0]
    limiter = TenantRateLimiter(
        requests_per_minute=2,
        window_seconds=60.0,
        clock=lambda: now[0],
    )
    assert limiter.allow("hyd_main") == (True, 0)
    assert limiter.allow("hyd_main") == (True, 0)
    allowed, retry_after = limiter.allow("hyd_main")
    assert allowed is False
    assert retry_after >= 1

    now[0] = 60.1
    assert limiter.allow("hyd_main") == (True, 0)


def test_multi_campus_isolation_and_invalid_campus(client: TestClient) -> None:
    bad = client.post(
        "/api/v1/query",
        json={"campus_id": "unknown_campus", "query": "tuition fee"},
    )
    assert bad.status_code == 400

    blank = client.post(
        "/api/v1/query",
        json={"campus_id": "hyd_main", "query": "   "},
    )
    assert blank.status_code == 400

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


def test_concurrent_burst_preserves_audit_chain(client: TestClient) -> None:
    def _send(i: int) -> tuple[int, bool]:
        q = (
            "What is the tuition fee deadline?"
            if i % 4 != 0
            else f"How do I apply for a semester bus pass? #{i}"
        )
        r = client.post("/api/v1/query", json={"campus_id": "hyd_main", "query": q})
        return r.status_code, r.json()["cache_hit"]

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(_send, range(30)))

    assert all(code == 200 for code, _ in results)
    assert any(hit for _, hit in results)
    assert audit_logger.verify_chain() is True
    assert len(audit_logger.get_events(limit=None)) == 30
