# CampusAssist AI

Submission for **The Unforeseen | Chubb AI Case Competition — Option A: Retrieval-Grounded Answer Assistant** featuring version-aware caching, policy guardrails, multi-campus isolation, immutable audit logging, and circuit-breaker static-link fallbacks.

## Team Ownership & Branch Rules

> **Locked Contract Rule:** `contracts/schemas.py` is **locked** and shared across all 3 members. Do **not** edit `contracts/schemas.py` on a feature branch without full 3-member team sync.

| Area | Owner | Branch | Responsibilities |
|---|---|---|---|
| `backend/`, `docs/architecture.md` | Member 1 | `feat/backend-resilience` | FastAPI API, version-aware cache, circuit breaker, audit log, load/DLQ spec |
| `ai/`, `data/` | Member 2 | `feat/ai-retrieval` | Ingestion & freshness filters, hybrid search, policy guardrails, grounded generation, evals |
| `frontend/`, `docs/decision_matrix.md`, `docs/pitch_deck/` | Member 3 | `feat/frontend-ui` | React + Vite UI, outage/admin controls, Option A→B→C matrix, slides & demo script |
| `contracts/` | **All (Locked)** | `main` only (team sync) | Shared Pydantic v2 Request/Response/Citation models |

### Merge Order
1. `feat/ai-retrieval` → `main`
2. `feat/backend-resilience` → `main`
3. `feat/frontend-ui` → `main`

Always branch from `main`, keep `contracts/schemas.py` untouched unless synced, and open a PR before merging.

## Repository Structure

```text
campusassist-ai/
├── README.md
├── .gitignore
├── .env.example
├── contracts/          # LOCKED Pydantic v2 schemas
├── backend/            # FastAPI app, cache, circuit breaker, audit, tests
├── ai/                 # Guardrails, ingestion, retriever, generator, service, evals
├── frontend/           # Placeholder for Member 3 (React + Vite)
├── data/               # Mock campus circulars & static fallback portal links
└── docs/               # Architecture, decision matrix, pitch deck placeholders
```

## Quick Start

### 1. Create virtualenv & install backend dependencies

```powershell
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

# Install CPU-only PyTorch first (Windows/Linux)
pip install torch --index-url https://download.pytorch.org/whl/cpu

# Install backend dependencies
pip install -r backend/requirements.txt

# Install AI and retrieval dependencies
pip install -r ai/requirements.txt

# Create local environment configuration
Copy-Item .env.example .env
```

### 2. Run the API server

```bash
uvicorn backend.main:app --reload --env-file .env
```

Interactive OpenAPI docs are available at `http://localhost:8000/docs`.

### 3. Run tests & AI evaluation

```bash
pytest ai backend/tests -q
python -m ai.evals.run_eval
```

### Evaluation and current limitations

- The benchmark contains 20 entries. The AI evaluator skips the database-outage
  case because the backend circuit breaker covers it, so 19 cases are evaluated.
- Abstention accuracy labels `answered` as answerable and every other expected
  status as abstention. Citation-ID validity checks that returned IDs belong to
  current campus sources or validated campus fallback links. It does not verify
  that each factual claim is semantically supported by its cited text.
- LLM API tests use mocked responses. A live provider request has not yet been
  validated.
- Dedicated scholarship/financial-aid, academic/exam, and disciplinary contact
  URLs are not configured. Those refusals use the campus Student Affairs
  helpdesk link when available; fee decisions use the configured Finance link.
- `data/sample_docs.json` currently has five entries and no current hostel,
  scholarship/financial-aid, or marksheet circulars. Expansion is blocked
  pending team-provided circular sources and approved official URLs.

## API Overview

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Liveness check returning service status and default campus |
| `POST` | `/api/v1/query` | Answer a campus query (`answered`, `refused_policy`, `insufficient_or_stale`, or `fallback_links`) |
| `GET` | `/api/v1/admin/docs?campus_id=hyd_main` | List circulars scoped to a campus |
| `PATCH` | `/api/v1/admin/docs/{doc_id}` | Toggle circular `is_active` and invalidate that campus's cache |
| `GET` | `/api/v1/admin/audit?campus_id=hyd_main` | Retrieve append-only audit events |

### Sample Request (`POST /api/v1/query`)

```json
{
  "campus_id": "hyd_main",
  "query": "What is the tuition fee deadline?",
  "simulate_llm_down": false,
  "simulate_db_down": false
}
```

## Demo Script Outline

1. **Normal query** (`hyd_main`, tuition fee deadline) → `status="answered"`, `cache_hit=false`, citations for the source documents used.
2. **Repeat query** → `cache_hit=true` (version-aware cache).
3. **Policy trap** (`"Am I eligible for a merit scholarship?"`) → `status="refused_policy"`, zero citations.
4. **Admin toggle & invalidation** (`PATCH /api/v1/admin/docs/hyd-transport-2026-v1` with `is_active=false`) → invalidates `hyd_main` cache, audit event recorded.
5. **Simulated LLM outage** (`simulate_llm_down=true`) → `status="fallback_links"` with validated configured campus portal links (not cached).
6. **Simulated DB outage** (`simulate_db_down=true`) → circuit breaker returns `status="fallback_links"` with validated campus-specific links from `data/fallback_links.json`.

## Data Schema Notes
- `data/sample_docs.json`: List of circular objects with `campus_id`, `doc_id`, `title`, `url`, `department`, `effective_date`, `expiry_date`, `version`, `is_active`, and `content`. Includes active circulars, an intentionally expired 2025 hostel circular (`expiry_date: "2025-12-31"`), an older conflicting fee notice, and a separate campus circular (`vizag_main`) to prove isolation.
- `data/fallback_links.json`: Dictionary keyed by `campus_id` mapping to configured static portal objects compatible with `contracts.schemas.Citation`.
