# CampusAssist AI — 2-Minute Live Demo Script

**Presenter:** Member 3 (Frontend & Product Walkthrough Lead)  
**Target Duration:** ~2 minutes (no tab switches or page reloads required for the primary walkthrough)  
**Starting State:**
- Campus Selector set to **`hyd_main` (Hyderabad Campus)**
- View set to **Student Helpdesk**
- **Simulate Outage** toggles both **OFF**
- API mode set to **Live API** (when backend is running) or **Mock** (for standalone preview)

---

## Primary Walkthrough (Preserved Exactly from Playbook)

### Scenario 1 — Normal Cited Answer + Cache Hit (~45 seconds)
1. Click the **Fee Deadline** quick prompt chip (or type verbatim):
   > `What is the semester fee payment deadline?`
2. **First request — narrate:**
   - *"CampusAssist returns `status: answered` with a Green/Neutral treatment. This fixture is illustrative demo data, not verified university policy."*
   - *"The demo answer uses the revised sample circular `hyd-fee-2026-v2` (effective `2026-07-01`), ahead of the older sample notice."*
   - Click a citation card to briefly open the **Source Inspector Drawer** showing `doc_id`, `version`, `effective_date`, `expiry_date`, and sample resource URL. Close the drawer.
   - Note the `cache_hit: false` badge and initial latency (`ms`).
3. Ask the **exact same question a second time** (click **Fee Deadline** again or re-submit).
4. **Second request — narrate:**
   - *"Notice `cache_hit: true` and the sharp latency drop from our version-aware per-campus cache — plus the unique new `trace_id`."*

### Scenario 2 — Policy Guardrail Refusal (~30 seconds)
1. Click the **Merit Scholarship** quick prompt chip (or type verbatim):
   > `Am I eligible for the merit scholarship?`
2. **Narrate:**
   - *"Notice this is NOT an error screen. It is an intentional Amber policy guardrail (`refused_policy`)."*
   - *"CampusAssist explicitly cannot make eligibility, academic, financial-aid, or disciplinary decisions."*
   - Point out the **sample Financial Aid & Scholarships Office** contact. Explain that its details are illustrative and must be verified before use.

---

## Additional Demonstrability (~45 seconds)

### Remaining State A — `insufficient_or_stale`
1. Click the **2025 Hostel Curfew** demo chip (or the `stale` test-state pill).
2. **Narrate:** *"Because `hyd-hostel-2025-v1` expired on `2025-12-31`, CampusAssist refuses to cite it as current policy. It shows an Orange notice, the last known effective date, and a Student Services contact option. The current demo opens a prefilled email draft; it does not submit a ticket."*

### Remaining State B — `fallback_links` & Live Outage Simulator
1. In the **left sidebar** (without switching tabs or reloading), flip **LLM Outage** (or **DB Circuit Breaker**) **ON**.
2. Notice the immediate Slate/Blue outage notice across the top of the workspace.
3. Click **Trigger Fallback Now** (or ask any question).
4. **Narrate:** *"In this demo, a simulated generation or database outage displays ‘Demo mode: service unavailable — showing sample campus links.’ The links appear immediately and the fallback response is not cached. They are illustrative, unverified fixtures, not confirmed university portals. The live seed data has three Hyderabad links and one each for Visakhapatnam and Bengaluru."*
5. Toggle **LLM Outage** back **OFF** to show instant recovery.

### Bonus Admin Proof (if Q&A allows — 20 seconds)
1. Click **Admin Console** in the sidebar.
2. Show the **Web3 Bento** operational overview (`/health` status, Response State Allocation, Outage Simulator beacon).
3. Ask the **Bus Pass Renewal** prompt twice, then in **Document Freshness Controls** toggle `hyd-transport-2026-v1` → show the cache-invalidation count and honest `cache_cleared` feedback.
4. Scroll to **Audit Viewer** to show the append-only in-memory audit log for the demo queries, refusal, fallback, and toggle. These records are not guaranteed to persist after the application restarts.
5. Switch Campus Selector to **`vizag_main`** or **`blr_main`** to prove campus isolation across both views.

## Screenshot Data Note

The four checked-in state screenshots are captured from the running app in
**Mock** mode; each response card is marked `mock`. They demonstrate UI states
and sample citations, not live API evidence. The checked-in `campus.edu`
contacts and portal URLs are illustrative demo fixtures and must be replaced
with institution-confirmed resources before real use. The helpdesk email draft
does not submit a ticket; verify the sample address before sending.
