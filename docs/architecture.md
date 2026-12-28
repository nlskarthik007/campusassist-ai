# CampusAssist AI — Architecture & Resilience Specification

**Owner:** Member 1 (`feat/backend-resilience`)  
**Scope:** API Gateway, Multi-Tenant Isolation (`campus_id`), Version-Aware Caching, Circuit Breakers, Rate Limiting, Append-Only Audit Logging & Load/DLQ Design.

---

## 1. System Architecture

CampusAssist AI implements **Option A (Retrieval-Grounded Answer Assistant)** as the low-latency hot path, paired with **Async Ingestion & Cache Invalidation** for admin circular updates and a decoupled **Phase 2 Hook (Option B: Smart Routing Queue + DLQ)** for unresolved or policy-refused queries.

```mermaid
flowchart TD
    UI["Student UI / Edge Channel Adapter"] --> GW["FastAPI Gateway (campus_id Allow-List + Sliding-Window Rate Limiter)"]
    GW --> DBCHECK{"DB Down Toggle?"}
    DBCHECK -- "Yes" --> DBFB["Static Portal Fallback (Top 3 Active Links)"]
    DBCHECK -- "No" --> CACHE["Version-Aware Cache (campus_id:vN:query | LRU + TTL | Optional Redis)"]
    CACHE -- "Hit (cache_hit=true)" --> AUDIT["Append-Only Audit Log (JSONL + SHA-256 Hash Chain)"]
    CACHE -- "Miss" --> CB["Circuit Breaker + 2.5s Timeout Guard (closed / open / half_open)"]
    CB -- "Open / Timeout / 429 / 5xx" --> LLMFB["LLM Fallback Links (Top 3 Active Portals, Never Cached)"]
    CB -- "Closed / Half-Open Probe" --> AI["AI Pipeline (Freshness Filter -> Hybrid Retrieval -> Policy Guardrail -> Grounded Answer)"]
    AI --> CWRITE{"Status != fallback_links?"}
    CWRITE -- "Yes" --> CACHE
    CWRITE -- "No" --> AUDIT
    DBFB --> AUDIT
    LLMFB --> AUDIT
    AUDIT --> RESP["QueryResponse + X-Trace-ID / X-Campus-ID / X-Cache-Hit"]

    ADMIN["Admin Portal (PATCH /api/v1/admin/docs/{doc_id})"] --> STORE["Thread-Safe Document Store (campus_id Scoped)"]
    STORE --> INV["Invalidate Campus Cache + Bump Version (vN -> vN+1)"]
    INV --> AUDIT

    RESP -. "Phase 2 Hook: refused_policy / insufficient_or_stale" .-> MQ["Message Queue (Retries + Exponential Backoff)"]
    MQ -. "Exhausted Retries" .-> DLQ["Dead-Letter Queue (DLQ)"]
    MQ -. "Success" .-> TICKET["Department Ticket + Tracking ID"]
```

---

## 2. Shared API Contracts (Locked with `contracts/schemas.py`)

`contracts/schemas.py` is locked across all three members.

| Endpoint | Request | Response |
|---|---|---|
| `GET /health` | None | Top-level `status` (`ok` or `degraded` when a breaker is `open`), `default_campus_id`, `allowed_campuses`, and component health for `api`, `docs_store`, `cache`, `circuit_breaker` (`llm` & `db`), `audit_log`, and `rate_limiter`. |
| `POST /api/v1/query` | `{ "campus_id", "query", "simulate_llm_down": false, "simulate_db_down": false }` | `{ "status", "answer", "citations": [...], "cache_hit", "latency_ms", "trace_id" }` plus `X-Trace-ID`, `X-Campus-ID`, and `X-Cache-Hit` headers. |
| `GET /api/v1/admin/docs` | Optional query param: `campus_id` | List of circular records scoped to `campus_id` (when provided). |
| `PATCH /api/v1/admin/docs/{doc_id}` | `{ "campus_id", "is_active": false }` | `{ "doc_id", "is_active", "cache_cleared", "doc", "cache_invalidated_count", "campus_cache_version", "trace_id" }`. |
| `GET /api/v1/admin/audit` | Query params: `campus_id`, `limit=50` (1–500) | Chronological array of latest immutable audit records containing `seq`, `timestamp`, `event_type`, `campus_id`, `trace_id`, `status`, `doc_ids`, `cache_hit`, `latency_ms`, `details`, `prev_hash`, and `record_hash`. |

Standardized `QueryStatus` values:
- `answered` — Grounded answer with clickable active citations and effective dates.
- `refused_policy` — Blocked eligibility, financial-aid, academic, or disciplinary decision request (zero AI decision-making).
- `insufficient_or_stale` — No active matching document found, or circulars are expired/conflicting.
- `fallback_links` — LLM timeout/outage, open circuit breaker, or DB outage; returns top 3 active verified portal links immediately.

---

## 3. Multi-Campus Tenant Isolation Boundaries

Every layer enforces strict isolation by `campus_id`:

1. **API Gateway Allow-List (`backend/config.py`)**: Rejects unknown or disallowed `campus_id` values with HTTP `400` on query, admin docs, doc toggle, and audit endpoints. Configured via `ALLOWED_CAMPUSES` (default: `hyd_main`, `vizag_main`, `blr_main`).
2. **Tenant-Scoped Rate Limiter (`backend/core/rate_limiter.py`)**: Independent sliding-window bucket per `campus_id`. A traffic spike on `hyd_main` returns HTTP `429` with `Retry-After` only for `hyd_main` without starving `vizag_main` or `blr_main`.
3. **Cache Key Prefixes & Versions (`backend/core/cache.py`)**: Keys follow `{campus_id}:v{version}:{normalized_query}`. Invalidating `hyd_main` increments only `hyd_main`'s version and deletes only `hyd_main:*` entries.
4. **Admin Document Scope (`backend/config.py`, `backend/api/admin.py`)**: `PATCH /api/v1/admin/docs/{doc_id}` matches both `doc_id` and `campus_id`, returning HTTP `404` on cross-campus mutation attempts.
5. **Fallback Links & Audit Trail**: Static fallback portals are keyed per `campus_id` in `data/fallback_links.json`, and `GET /api/v1/admin/audit?campus_id=...` filters strictly by tenant.

---

## 4. Version-Aware Cache & Invalidation Flow

- **Normalization**: Queries are lowercased, trimmed, and whitespace-collapsed before key construction.
- **Bounds & Expiry**: In-memory `OrderedDict` LRU cache (`CACHE_MAX_ENTRIES=2000`, `CACHE_TTL_SECONDS=3600`) prevents unbounded growth during registration/fee bursts.
- **Deep Copy Isolation**: Reads and writes deep-copy `QueryResponse` so per-request mutations (`trace_id`, `latency_ms`, `cache_hit`) never corrupt stored entries.
- **Negative-Cache Protection**: Responses with `status="fallback_links"` or `simulate_llm_down=true` are never stored in cache, preventing outage poisoning.
- **Live Invalidation**: Calling `PATCH /api/v1/admin/docs/{doc_id}` updates `is_active` under lock, removes all cached entries for that campus, bumps the campus version (`vN → vN+1`), records `admin_doc_toggle` in the audit log, and returns `cache_cleared`.
- **Optional Redis Backend**: Setting `REDIS_ENABLED=true` and `REDIS_URL=redis://...` activates the Redis adapter (lazy import, JSON serialization via Pydantic v2, `campusassist:ver:{campus_id}` version key). If Redis is unavailable at startup or runtime, it logs a warning and falls back cleanly to memory.

---

## 5. Circuit Breaker & Graceful Degradation Matrix

`backend/core/circuit_breaker.py` implements a thread-safe `closed` / `open` / `half_open` circuit breaker guarded by a **2.5s timeout budget** (`LLM_TIMEOUT_SECONDS=2.5`) running on daemon threads so stalled provider sockets cannot hang shutdown:

- **CLOSED**: Calls proceed normally; consecutive failures/timeouts increment `failure_count`. At `CIRCUIT_BREAKER_FAILURE_THRESHOLD` (default `3`), the breaker trips to `OPEN`.
- **OPEN**: Requests short-circuit immediately to `fallback_links` (`query_llm_circuit_open`), protecting latency and downstream capacity. `/health` reports `"status": "degraded"`.
- **HALF_OPEN**: After `CIRCUIT_BREAKER_RECOVERY_SECONDS` (default `30.0s`), exactly one probe request is permitted. Success closes the breaker; failure re-opens it immediately.
- **Chaos Toggle Safety**: Explicit `simulate_llm_down=true` requests bypass breaker failure counting so live demos recover immediately on the next healthy query.

| Failure Scenario | Detection Signal | API Status | Fallback Behavior | Cached? |
|---|---|---|---|---|
| AI / LLM Provider Down or Slow | Timeout (> 2.5s), exception (HTTP 429/5xx), open breaker, or `simulate_llm_down=true` | `fallback_links` | Bypass LLM; return top 3 active verified portal links | Never |
| Vector DB / Doc Source Down | `simulate_db_down=true` (or read timeout / connection error) | `fallback_links` | Serve static official portal links (production: cache-first for known topics, else static portals) | Never |
| Outdated / Conflicting Circulars | Expired `expiry_date`, `is_active=false`, or no match | `insufficient_or_stale` | Abstain from guessing; direct student to helpdesk | Yes (until doc toggle) |
| Policy Trap (Eligibility / Aid / Discipline) | Guardrail keyword/intent match | `refused_policy` | Hard refusal with zero citations and zero AI decision-making | Yes (deterministic) |

---

## 6. Immutable Audit Log & Production DLQ Specification

### Current Implementation (`backend/core/audit.py`)
- Thread-safe, append-only JSONL file (`AUDIT_LOG_PATH`, default `backend/runtime/audit.jsonl`).
- Every record is hash-chained using SHA-256 (`prev_hash` → `record_hash`, starting from `"GENESIS"`).
- Reloads existing entries on startup so history survives restarts.
- `audit_logger.verify_chain()` detects tampering, reordering, or dropped lines and is surfaced in `GET /health` under `components.audit_log.chain_valid`.
- Captures query events (`query_answered`, `query_cache_hit`, `query_llm_fallback`, `query_llm_timeout`, `query_llm_circuit_open`, `query_db_fallback`, `query_rate_limited`) and admin events (`admin_doc_toggle`) with top-level `doc_ids`, `cache_hit`, and `latency_ms`.

### Production Migration & Phase 2 DLQ Spec (Option B Hook)
When graduating from prototype to production:
1. **Immutable Audit Sink**: Replace local JSONL with append-only PostgreSQL/SQLite WAL + periodic export to S3 Object Lock (WORM retention) partitioned by `campus_id` and date.
2. **Phase 2 Routing Queue**: Publish `refused_policy` and `insufficient_or_stale` events (opt-in by workflow) to a durable message queue (SQS / RabbitMQ / Redis Streams) keyed by `trace_id` and `campus_id`.
3. **Retries & Backoff**: Consumer attempts department classification & ticket creation up to 3 times with exponential backoff (e.g. `1s → 5s → 30s`) and idempotency key `trace_id`.
4. **Dead-Letter Queue (DLQ)**: Messages exceeding max retries move to `campusassist-routing-dlq` with original payload, failure reason, and attempt count. Ops alerts trigger if DLQ depth > 0 for 5 minutes; replay tool re-drives messages once the downstream ticketing API recovers.
5. **Tracking ID**: Return a `ticket_tracking_id` linked to `trace_id` so students and administrators share an end-to-end audit trail.

---

## 7. Load Assumptions, SLA Targets & Measured Benchmark

### Target Assumptions (Peak Registration / Fee / Hostel Windows)
- **Baseline**: ~50–100 queries/day per campus.
- **Peak Spike**: 5,000+ concurrent students (~200–300 RPS burst), with 70–80% concentrated on the top 20–30 recurring topics.
- **Targets**: ≥ 70% cache hit ratio, P95 < 300ms (cached) / < 2.5s (uncached), ≥ 95% citation faithfulness, ≥ 99.5% uptime including degraded `fallback_links` mode.

### Measured Concurrent Burst Result (`python -m backend.tests.load_test`)
Run in-process with FastAPI `TestClient`, 25 concurrent worker threads, ~80% recurring hot topics / ~20% unique queries, 10% `vizag_main` multi-campus mix, and 2% simulated LLM outages (rate limiter disabled for raw throughput measurement):

| Metric | Target | Measured |
|---|---|---|
| Total Requests / Workers | 200–300 RPS burst | 500 requests / 25 workers in 1.790s (**279.4 RPS**) |
| Error Rate | ~0% | **0 errors** (0.0%) |
| Cache Hit Ratio | ≥ 70% | **78.2%** (383 / 490 non-fallback) |
| Cached Latency (P50 / P95 / P99) | P95 < 300ms | **79.4ms / 91.1ms / 281.5ms** |
| Uncached Latency (P50 / P95 / P99) | P95 < 2.5s | **80.4ms / 251.3ms / 270.4ms** |
| Fallback Latency (P50 / P95) | Immediate link return | **80.1ms / 87.0ms** (n=10) |
| Audit Hash Chain Integrity | 100% valid | **True** (500 / 500 events) |
| LLM Circuit Breaker State | `closed` | **closed** |

> **Benchmark note:** Uncached latency above reflects the in-process deterministic AI pipeline (no external LLM network call). When Member 2 attaches a live LLM provider, the 2.5s `llm_circuit_breaker` timeout guard enforces the upper latency bound and serves `fallback_links` immediately upon timeout or provider 429/5xx.

---

## 8. Configuration Reference (Environment Variables)

| Variable | Default | Purpose |
|---|---|---|
| `DEFAULT_CAMPUS_ID` | `hyd_main` | Default tenant identifier |
| `ALLOWED_CAMPUSES` | `hyd_main,vizag_main,blr_main` | Comma-separated tenant allow-list |
| `REDIS_ENABLED` | `false` | Enable optional Redis cache adapter |
| `REDIS_URL` | `redis://localhost:6379/0` | Redis connection URL |
| `CACHE_TTL_SECONDS` | `3600` | Cache entry TTL in seconds |
| `CACHE_MAX_ENTRIES` | `2000` | Max in-memory LRU cache entries |
| `LLM_TIMEOUT_SECONDS` | `2.5` | Circuit-breaker timeout guard for AI calls |
| `CIRCUIT_BREAKER_FAILURE_THRESHOLD` | `3` | Consecutive failures before tripping `open` |
| `CIRCUIT_BREAKER_RECOVERY_SECONDS` | `30.0` | Cooldown before `half_open` probe |
| `RATE_LIMIT_RPM` | `1200` | Per-campus requests/minute limit (`0` disables) |
| `AUDIT_LOG_PATH` | `backend/runtime/audit.jsonl` | Append-only JSONL audit file path |

---

## 9. Round 2 ("The Unforeseen" Twist) Readiness

- **New Campus Onboarding**: Add the campus ID to `ALLOWED_CAMPUSES`, add portal entries to `data/fallback_links.json`, and ingest circulars tagged with the new `campus_id`. Zero backend code changes needed.
- **New Channel (e.g., WhatsApp Webhook)**: Add a thin edge adapter router that maps webhook payloads to `QueryRequest` and calls the same isolated gateway/cache/breaker/audit spine.
- **Budget / Rate-Limit Cut**: Lower `RATE_LIMIT_RPM` and tighten `CACHE_TTL_SECONDS` / `LLM_TIMEOUT_SECONDS` via environment variables; 70%+ cache hits plus instant `fallback_links` preserve availability without LLM spend.
- **Compliance Incident**: Toggle affected circulars off via `PATCH /api/v1/admin/docs/{doc_id}` for instant per-campus cache invalidation, and export the hash-chained JSONL audit log filtered by `campus_id` for review.
