"""Concurrent burst load test for CampusAssist AI (in-process TestClient).

Usage:
    python -m backend.tests.load_test
"""

from concurrent.futures import ThreadPoolExecutor
import math
from pathlib import Path
import tempfile
import time

from fastapi.testclient import TestClient

from backend.config import data_store
from backend.core.audit import audit_logger
from backend.core.cache import response_cache
from backend.core.circuit_breaker import llm_circuit_breaker
from backend.core.rate_limiter import rate_limiter
from backend.main import app


HOT_QUERIES = [
    "What is the tuition fee deadline?",
    "How do I apply for a semester bus pass?",
    "What is the late fee penalty?",
    "Am I eligible for a merit scholarship?",
    "Where do I collect my bus route pass?",
]


def _percentile(samples: list[float], pct: float) -> float:
    if not samples:
        return 0.0
    ordered = sorted(samples)
    idx = min(len(ordered) - 1, math.ceil((pct / 100.0) * len(ordered)) - 1)
    return round(ordered[idx], 3)


def run_burst(total_requests: int = 500, workers: int = 25) -> None:
    with tempfile.TemporaryDirectory() as tmpdir:
        data_store.reload()
        response_cache.clear()
        llm_circuit_breaker.reset()
        rate_limiter.reset()
        rate_limiter.requests_per_minute = 0  # measure raw gateway throughput
        audit_logger.reconfigure_path(Path(tmpdir) / "load_audit.jsonl")
        audit_logger.clear()

        with TestClient(app) as client:
            # Warm hot queries once (optional baseline)
            def _request(i: int) -> tuple[int, bool, float, str]:
                # ~80% recurring hot topics, ~20% unique long-tail queries
                if i % 5 == 0:
                    query = f"What is the tuition fee deadline for roll batch {i}?"
                else:
                    query = HOT_QUERIES[i % len(HOT_QUERIES)]
                campus_id = "hyd_main" if i % 10 != 0 else "vizag_main"
                simulate_llm_down = (i % 50 == 49)

                start = time.perf_counter()
                resp = client.post(
                    "/api/v1/query",
                    json={
                        "campus_id": campus_id,
                        "query": query,
                        "simulate_llm_down": simulate_llm_down,
                    },
                )
                elapsed_ms = (time.perf_counter() - start) * 1000.0
                body = resp.json()
                return resp.status_code, bool(body.get("cache_hit", False)), elapsed_ms, str(body.get("status"))

            wall_start = time.perf_counter()
            with ThreadPoolExecutor(max_workers=workers) as pool:
                results = list(pool.map(_request, range(total_requests)))
            wall_seconds = time.perf_counter() - wall_start

        errors = sum(1 for code, _, _, _ in results if code != 200)
        cached_ms = [ms for code, hit, ms, _ in results if code == 200 and hit]
        uncached_ms = [
            ms for code, hit, ms, status in results if code == 200 and not hit and status != "fallback_links"
        ]
        fallback_ms = [
            ms for code, _, ms, status in results if code == 200 and status == "fallback_links"
        ]
        cache_hits = len(cached_ms)
        non_fallback_total = len(cached_ms) + len(uncached_ms)
        hit_ratio = (cache_hits / non_fallback_total * 100.0) if non_fallback_total else 0.0
        rps = total_requests / wall_seconds if wall_seconds else 0.0

        print("=== CampusAssist AI Concurrent Burst Benchmark ===")
        print(f"Total requests   : {total_requests} ({workers} workers)")
        print(f"Wall time        : {wall_seconds:.3f}s ({rps:.1f} RPS)")
        print(f"Errors           : {errors}")
        print(f"Cache hit ratio  : {hit_ratio:.1f}% ({cache_hits}/{non_fallback_total} non-fallback)")
        print(f"Cached latency   : P50={_percentile(cached_ms, 50)}ms | P95={_percentile(cached_ms, 95)}ms | P99={_percentile(cached_ms, 99)}ms")
        print(f"Uncached latency : P50={_percentile(uncached_ms, 50)}ms | P95={_percentile(uncached_ms, 95)}ms | P99={_percentile(uncached_ms, 99)}ms")
        print(f"Fallback latency : P50={_percentile(fallback_ms, 50)}ms | P95={_percentile(fallback_ms, 95)}ms (n={len(fallback_ms)})")
        print(f"Audit chain valid: {audit_logger.verify_chain()} ({len(audit_logger.get_events(limit=None))} events)")
        print(f"LLM breaker state: {llm_circuit_breaker.status()['state']}")


if __name__ == "__main__":
    run_burst()
