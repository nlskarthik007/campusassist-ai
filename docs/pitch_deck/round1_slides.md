---
marp: true
theme: default
paginate: true
title: CampusAssist AI — Round 1 Pitch Deck (Template)
---

<!-- Slide 1 -->
# CampusAssist AI
### Trustworthy University Student Helpdesk — **Option A: Retrieval-Grounded Answer Assistant**

**Team:** The Unforeseen | Chubb AI Case Competition  
**Tracks:** AI Retrieval & Guardrails (Member 2) · Backend Resilience (Member 1) · Frontend & Walkthrough (Member 3)

> *Core promise:* Grounded answers, visible policy guardrails, strict multi-campus isolation, and graceful failure handling — never just another generic chatbot.

---

<!-- Slide 2 -->
## The Problem: Why Generic Chatbots Fail Universities

Students ask high-stakes questions about tuition deadlines, late fees, bus passes, hostel rules, and scholarships. Generic chatbots fail in four ways:

1. **Stale or conflicting policies:** Citing superseded or expired circulars (e.g., an outdated 2025 hostel circular or initial fee notice).
2. **Unauthorized decisions:** Guessing on personal eligibility, fee waivers, grade changes, or disciplinary appeals.
3. **Cross-campus confusion:** Mixing notices from Hyderabad (`hyd_main`), Visakhapatnam (`vizag_main`), and Bengaluru (`blr_main`).
4. **Hard failures during outages:** Leaving students stranded when an LLM provider or document database goes down.

---

<!-- Slide 3 -->
## Our Solution: CampusAssist AI (Option A)

Every query flows through a strict, locked contract (`contracts/schemas.py`) with **four explicit, high-contrast outcomes**:

| API `status` | UI Cue | Guarantee |
|---|---|---|
| `answered` | Green / Neutral | Concise answer grounded in active circulars + clickable citations, effective dates, cache-hit & latency badges |
| `refused_policy` | Amber Warning | Intentional guardrail explaining decisions the AI cannot make + illustrative sample contact link |
| `insufficient_or_stale` | Orange Notice | Honest warning when current info is missing/expired/conflicting + last known date + sample Student Services contact option (email draft in this demo; no ticket submission) |
| `fallback_links` | Slate / Blue Banner | Demo-mode message + up to 3 illustrative sample campus links shown immediately (never cached) |

---

<!-- Slide 4 -->
## System Architecture & Reliability

```text
Student / Admin UI (React + Vite, feat/frontend-ui)
        │  GET /health · POST /api/v1/query · GET/PATCH /admin/docs · GET /admin/audit
        ▼
FastAPI Gateway (backend/, feat/backend-resilience)
  ├── Campus Allow-List Isolation (hyd_main | vizag_main | blr_main)
  ├── DB Circuit Breaker → static fallback_links (bypass cache)
  ├── Version-Aware Cache ({campus_id}:{query}, bumped on admin doc toggle)
  └── Append-Only Audit Logger (timestamp, event_type, campus_id, trace_id, status)
        │
        ▼
AI Retrieval & Guardrail Pipeline (ai/, feat/ai-retrieval)
  ├── Policy Guardrail Check → refused_policy (0 citations)
  ├── Active & Expiry Metadata Filter (blocks expired/inactive circulars)
  ├── Recency-Aware Retrieval (prefers latest effective_date / version)
  └── Answer Formatter + Citation Objects (illustrative demo fixtures)
```

---

<!-- Slide 5 -->
## Grounded Answers, Citations & Version-Aware Caching

- **Clickable demo-resource cards** display `doc_id`, title, department, `version`, `effective_date`, `expiry_date`, and the sample resource URL. Sample data is not verified university information.
- **Superseding notices handled cleanly:** When `hyd-fee-2026-v2` (effective `2026-07-01`) and `hyd-fee-2026-v1` (effective `2026-01-15`) both match, the latest active circular is prioritized.
- **Version-aware caching:** Repeating the same campus question returns `cache_hit: true` with a visible latency drop.
- **Instant admin invalidation:** Toggling a document via `PATCH /api/v1/admin/docs/{doc_id}` invalidates only that campus's cache, bumps the campus cache version, and surfaces `cache_cleared` feedback in the UI.

*Insert screenshot:* `docs/pitch_deck/answered.png`

---

<!-- Slide 6 -->
## Safety Guardrails & Honest Abstention

### Policy Refusal (`refused_policy`)
- Explicitly refuses **eligibility**, **academic**, **financial-aid**, and **disciplinary** decisions.
- Styled as an intentional Amber safety guardrail — never an error screen.
- Immediately routes the student to the relevant campus office contact link (e.g., Financial Aid & Scholarships Office).

*Insert screenshot:* `docs/pitch_deck/refused_policy.png`

### Missing or Expired Data (`insufficient_or_stale`)
- Blocks expired circulars (e.g., `hyd-hostel-2025-v1`, expired `2025-12-31`).
- Displays an honest Orange notice, the last known effective date (when available), and a Student Services contact option. The demo opens an email draft; there is no ticket-submission API.

*Insert screenshot:* `docs/pitch_deck/insufficient_or_stale.png`

---

<!-- Slide 7 -->
## Multi-Campus Isolation & Outage Resilience

- **Strict campus isolation:** Shared Campus Selector (`hyd_main`, `vizag_main`, `blr_main`) across Student and Admin views. Backend rejects unknown campuses (`400`), prevents cross-campus doc toggles (`404`), and keys cache entries by `{campus_id}:{normalized_query}`.
- **Live Outage Simulator:** One-click toggles for `simulate_llm_down` and `simulate_db_down` demonstrate graceful fallback **without reloading or taking down real servers**.
- **Fallback banner:** *"Demo mode: service unavailable — showing sample campus links."* followed immediately by the available sample links (up to three). Current live seed data has three Hyderabad links, but only one each for Visakhapatnam and Bengaluru; none are confirmed official resources.
- Outage responses are **never written to cache**, protecting subsequent healthy queries.

*Insert screenshot:* `docs/pitch_deck/fallback_links.png`

---

<!-- Slide 8 -->
## Decision Matrix & 4-Week Rollout Summary

See [`docs/decision_matrix.md`](../decision_matrix.md) for the full rubric and rationale.

- **Option A — Retrieval-Grounded Answer Assistant:** **5.00 / 5.00** *(Recommended for MVP)*
- **Option B — Workflow Copilot:** 3.20 / 5.00 *(Future phased addition for low-risk drafts)*
- **Option C — Full Autonomous Agent:** 1.20 / 5.00 *(Out of scope — unacceptable policy risk)*

**4-Week Path to Pilot:**
1. **Week 1:** Locked contracts, guardrails, Student/Admin UI & 4 response states.
2. **Week 2:** Hybrid retrieval, live FastAPI wiring, eval expansion, campus data parity.
3. **Week 3:** Redis cache, persistent audit log + DLQ, load testing, adversarial evals.
4. **Week 4:** Red-team policy audit, pilot launch on `hyd_main`, operational runbook.

---

<!-- Slide 9 -->
## Live 2-Minute Product Walkthrough

1. **Scenario 1 — Normal Cited Answer + Cache Hit**  
   Ask *"What is the semester fee payment deadline?"* twice on `hyd_main`.  
   → First run: grounded answer + clickable citation (`hyd-fee-2026-v2`).  
   → Second run: `cache_hit: true` + visible low-latency drop.
2. **Scenario 2 — Policy Guardrail Refusal**  
   Ask *"Am I eligible for the merit scholarship?"*  
   → Instant `refused_policy` Amber banner + Financial Aid office contact.
3. **Additional Proof Points (zero reload):**  
   → Click `stale` chip to show `insufficient_or_stale` and the helpdesk email-draft option.  
   → Toggle **Simulate Outage** in sidebar to show `fallback_links` immediately.
   → Open **Admin Console** to toggle a doc (`cache_cleared`) and inspect the **append-only in-memory audit log**. Records are not guaranteed to persist after the application restarts.
