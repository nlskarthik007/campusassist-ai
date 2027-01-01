---
marp: true
theme: default
paginate: true
title: CampusAssist AI — Round 2 Twist Backup (Exactly 2 Slides)
---

<!-- Slide 1 of 2 -->
# Round 2 Twist Response: Rapid Architecture Adaptation

**Twist Constraint:** `[INSERT JUDGE TWIST HERE — e.g., sudden regulation change, multi-lingual demand, LLM outage, campus expansion, or malicious prompt injection]`

### How Option A Absorbs This Twist Without Rebuilding

| Layer | Immediate Safeguard Already Built | Targeted Adjustment for This Twist |
|---|---|---|
| **Contract (`contracts/schemas.py`)** | Locked `QueryStatus` enum (`answered`, `refused_policy`, `insufficient_or_stale`, `fallback_links`) | `[Reuse existing status / note if team sync needed]` |
| **AI & Data (`ai/`, `data/`)** | Active/expiry metadata filter + guardrail phrase list + recency ranking | `[Update circular set, guardrail rule, or threshold]` |
| **Backend (`backend/`)** | Per-campus version-aware cache, DB circuit breaker, append-only in-memory audit log | `[Invalidate affected campus cache / adjust circuit breaker]` |
| **UI (`frontend/`)** | Clear status banners, Campus Selector, Audit Viewer, Outage Simulator | `[Update banner copy, contact routing, or campus tag]` |

---

<!-- Slide 2 of 2 -->
# Verification, Risk Controls & Next Action

### Before Accepting Any Twist Change into Production

1. **Zero Silent Failures:** Verify all 4 states still render clearly (`answered`, `refused_policy`, `insufficient_or_stale`, `fallback_links`).
2. **Cache Safety Check:** Run `PATCH /api/v1/admin/docs/{doc_id}` and confirm **`cache_cleared`** invalidates stale answers for the impacted campus without affecting other campuses.
3. **Audit Proof:** Confirm every new decision, refusal, fallback, or admin change appears in `GET /api/v1/admin/audit` with a unique `trace_id`.
4. **Honest Fallback:** If the twist breaks generation or retrieval, flip directly to `fallback_links` with clearly labeled sample campus links. They are illustrative, not verified official resources.

The audit log is in memory only; records are not guaranteed to persist after the application restarts.

**Immediate Owner & ETA:** `[Member 1 / Member 2 / Member 3]` · **First Verification Command:** `[e.g., pytest backend/tests/test_resilience.py · python ai/evals/run_eval.py · npm run build]`
