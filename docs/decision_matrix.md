# Decision Matrix & 4-Week Build Plan

**Project:** CampusAssist AI — *The Unforeseen | Chubb AI Case Competition*  
**Owner:** Member 3 (`feat/frontend-ui`)  
**Status:** Complete draft — weights marked as *proposed* pending 3-member team sign-off.

---

## 1. Strategic Options Evaluated

Per repository architecture (`README.md` and starter `docs/decision_matrix.md`), we evaluated three progressively autonomous designs for a university student helpdesk:

| Option | Architecture | What the System Does |
|---|---|---|
| **Option A** *(Recommended)* | **Retrieval-Grounded Answer Assistant** | Answers demo policy questions from active, non-expired, campus-scoped sample circulars with clickable citations, deterministic policy refusal guardrails, version-aware caching, an append-only in-memory audit log, and sample-link circuit-breaker fallbacks. |
| **Option B** | **Workflow Copilot** | Performs Option A retrieval **plus** drafts or pre-fills multi-step student requests (e.g., bus pass renewals, fee installment forms, helpdesk tickets) for human staff approval before submission. |
| **Option C** | **Full Autonomous Agent** | Independently executes end-to-end actions across university systems (evaluating scholarship eligibility, approving waivers, modifying grades, submitting forms, or issuing refunds) with minimal human review. |

---

## 2. Evaluation Criteria & Weights

Weights reflect university compliance, Chubb-style risk governance, and hackathon-to-pilot feasibility *(proposed weights; confirm with team before final submission)*:

| # | Criterion | Weight | What We Measure |
|---|---|---|---|
| 1 | **Hallucination & Policy Risk Control** | **35%** | Ability to prevent fabricated deadlines, expired circulars, cross-campus leakage, and unauthorized personal decisions. |
| 2 | **Resilience During Outages** | **25%** | Graceful degradation when the LLM provider or document database fails, showing sample links in this demo; campus resources are not verified. |
| 3 | **Auditability & Governance** | **20%** | Traceability (`trace_id`, citations, effective dates, cache version, append-only in-memory audit log); records are not guaranteed to persist after restart. |
| 4 | **Time to Safe MVP** | **20%** | Speed and reliability of shipping a tested, trustworthy MVP within a 4-week pilot window using a small engineering team. |

**Total Weight:** `35% + 25% + 20% + 20% = 100%`  
**Scoring Scale:** `1` (Poor / High Risk) to `5` (Excellent / Low Risk)

---

## 3. Weighted Option A → B → C Scorecard

| Criterion | Weight | Option A: Retrieval-Grounded | Option B: Workflow Copilot | Option C: Full Autonomous Agent |
|---|---:|---:|---:|---:|
| Hallucination & Policy Risk Control | 35% | **5** *(1.75)* | 3 *(1.05)* | 1 *(0.35)* |
| Resilience During Outages | 25% | **5** *(1.25)* | 3 *(0.75)* | 1 *(0.25)* |
| Auditability & Governance | 20% | **5** *(1.00)* | 4 *(0.80)* | 2 *(0.40)* |
| Time to Safe MVP | 20% | **5** *(1.00)* | 3 *(0.60)* | 1 *(0.20)* |
| **Weighted Total (max 5.00)** | **100%** | **5.00** | **3.20** | **1.20** |

> *Note on scores:* Scores evaluate suitability for **Phase 1 university helpdesk deployment** (safe MVP), not long-term ceiling. Once Option A passes pilot evaluations, selected low-risk workflows from Option B can be layered on top safely.

---

## 4. Score Rationale

### Option A — Retrieval-Grounded Answer Assistant (`5.00 / 5.00`)
- **Hallucination & Policy Risk Control (5/5):** Enforces hard gates before generation (`check_policy_guardrail`), excludes expired or disabled circulars (`filter_active_docs`), strictly scopes every query by `campus_id`, and refuses unsupported/stale topics via `insufficient_or_stale`.
- **Resilience During Outages (5/5):** Read-only architecture degrades to illustrative sample links (`fallback_links`) under both `simulate_llm_down` and `simulate_db_down` without poisoning the cache or leaving partial mutations behind. These links are not verified university resources.
- **Auditability & Governance (5/5):** Every query, cache hit, refusal, fallback, and admin doc toggle emits a structured audit record with `timestamp`, `event_type`, `campus_id`, `trace_id`, and `status`.
- **Time to Safe MVP (5/5):** Requires zero write integrations into legacy ERP/SIS systems. All three team tracks (AI, Backend, Frontend) integrate cleanly over the locked Pydantic v2 contract (`contracts/schemas.py`).

### Option B — Workflow Copilot (`3.20 / 5.00`)
- **Hallucination & Policy Risk Control (3/5):** Drafting forms introduces higher risk if an incorrect campus circular pre-fills a deadline, fee amount, or eligibility assumption—even with human review.
- **Resilience During Outages (3/5):** Read fallbacks still work, but draft/queue pipelines add failure modes (unsaved forms, stale drafts when circulars update).
- **Auditability & Governance (4/5):** Human-in-the-loop approval helps accountability, though tracking draft revisions alongside source circular versions requires additional schema and storage.
- **Time to Safe MVP (3/5):** Needs authentication, role-based access control, approval queues, and ERP/ticketing adapters—extending delivery well beyond a safe initial release.

### Option C — Full Autonomous Agent (`1.20 / 5.00`)
- **Hallucination & Policy Risk Control (1/5):** Unacceptable institutional risk. Allowing an LLM to adjudicate scholarships, fee waivers, grade changes, or disciplinary appeals violates governance, fairness, and compliance standards.
- **Resilience During Outages (1/5):** Outages or partial write failures can leave student records inconsistent (duplicate waivers, failed fee adjustments) requiring manual rollback.
- **Auditability & Governance (2/5):** Autonomous multi-step reasoning is difficult to explain to students, auditors, or appeals boards.
- **Time to Safe MVP (1/5):** Requires extensive legal sign-off, fine-grained RBAC, transactional rollbacks, and red-teaming before touching production records.

---

## 5. Final Recommendation

**Adopt Option A (Retrieval-Grounded Answer Assistant) for MVP and initial campus pilot**, with an explicit, disciplined boundary:

1. **Zero autonomous decisions** on eligibility, academics, financial aid, or discipline (`refused_policy` + illustrative sample contact link).
2. **Honest abstention** whenever official circulars are missing, outdated, or conflicting (`insufficient_or_stale` + escalation path).
3. **Graceful outage survival** via static sample links (`fallback_links`, never cached); the demo fixtures are not confirmed official portals.
4. **Future Option A → B expansion:** Only after Option A meets citation accuracy, latency, and audit targets during Week 4 pilot testing should the team evaluate low-risk **Option B** additions (e.g., pre-filled ticket escalation drafts with mandatory human submission). **Option C** remains explicitly out of scope for policy-sensitive student decisions.

---

## 6. Four-Week Build Plan

| Week | Focus & Objectives | Member 1 (Backend) | Member 2 (AI & Data) | Member 3 (Frontend & Docs) | Exit Gate / Deliverable |
|---|---|---|---|---|---|
| **Week 1** | **Contracts, Scaffold & Core Guardrails** | FastAPI app skeleton, `GET /health`, `POST /api/v1/query`, in-memory version-aware cache, circuit breaker, append-only audit logger. | Seed `data/sample_docs.json` & `data/fallback_links.json`, policy guardrail phrase set, active/expiry metadata filter, stub eval runner. | React + Vite + TS scaffold in `frontend/`, Student & Admin skeletons, all 4 response states, Campus Selector, Audit Viewer, Outage Simulator. | Locked `contracts/schemas.py`, all 4 statuses testable end-to-end against mocked data. |
| **Week 2** | **Retrieval Quality & Live Integration** | Align `PATCH /api/v1/admin/docs/{doc_id}` response (`cache_cleared` + `cache_invalidated_count`), CORS hardening, campus allow-list enforcement. | Upgrade retriever to hybrid BM25 + dense embeddings, conflict resolution prioritizing latest `effective_date` / `version`, expand `vizag_main` & `blr_main` circulars & 3 static links each. | Switch UI from Mock to Live API, verify `cache_cleared` feedback, verify Scenario 1 (cache hit latency drop) & Scenario 2 (`refused_policy`), finalize Decision Matrix & Pitch Deck. | Live end-to-end integration test passing on all 3 campuses; PR merge order respected (AI → Backend → Frontend). |
| **Week 3** | **Production Hardening & Scale** | Swap in-memory cache for Redis, persist append-only audit logs to a database + Dead-Letter Queue (DLQ), load testing for latency SLAs, rate limiting. | Expand `ai/evals/benchmark.json` with adversarial prompts, paraphrased policy traps, conflicting notices, and multi-campus leakage tests. | Accessibility & responsive QA (keyboard, contrast, reduced motion), capture final live screenshots, ticket-escalation API wiring (if approved). | Automated eval suite green, documented p95 cache-hit vs uncached latencies, zero cross-campus leaks. |
| **Week 4** | **Red-Team, Pilot Rollout & Handoff** | On-call runbook, circuit-breaker trip alerts, backup static portal publishing workflow, final deployment health checks. | Red-team policy refusal testing with Student Affairs, citation faithfulness review, document ingestion SOP for campus admins. | Pilot launch walkthrough with campus staff, capture feedback, rehearse 2-minute live demo, finalize Round 1 & Round 2 twist decks. | Signed-off pilot launch on `hyd_main`, complete audit trail verified, judge-ready presentation package. |

---

## 7. Open Team Confirmation Items

- Confirm final percentage weights in Section 2 (currently proposed `35 / 25 / 20 / 20`).
- The current PATCH response provides `cache_invalidated_count` and `campus_cache_version`, but no explicit `cache_cleared` field. The frontend derives `true` only when the count is positive, `false` when it is zero, and `unknown` when neither field is usable. Any API contract change remains Member 1's decision.
- Confirm with Member 2 adding active circulars for `blr_main` and 2 additional static fallback links each for `vizag_main` and `blr_main`.
- Current campus links, circulars, and contact details are illustrative fixtures, not verified university resources.
- The current append-only audit log is in memory; records are not guaranteed to persist after the application restarts.
