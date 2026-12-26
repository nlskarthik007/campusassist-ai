# CampusAssist AI — Frontend (Member 3)

**Owner:** Member 3 (`feat/frontend-ui`)

This directory is reserved for the **React + Vite** web application.

## Planned Features
- Campus selector (`hyd_main`, `vizag_main`, `blr_main`) for multi-campus isolation demos
- Student Q&A panel displaying:
  - Status badges (`answered`, `refused_policy`, `insufficient_or_stale`, `fallback_links`)
  - Grounded answer text with clickable source `Citation` cards (version, effective/expiry dates)
  - Cache hit indicator, latency (`ms`), and `trace_id`
- Outage simulation toggles (`simulate_llm_down`, `simulate_db_down`)
- Admin console wired to:
  - `GET /api/v1/admin/docs?campus_id=...`
  - `PATCH /api/v1/admin/docs/{doc_id}` (toggle circular `is_active` and trigger cache invalidation)
  - `GET /api/v1/admin/audit?campus_id=...`

## Contract Reminder
Consume the locked Pydantic schemas from `../contracts/schemas.py` without editing them on your feature branch.
