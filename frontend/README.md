# CampusAssist AI — Frontend

The React + Vite application provides the Student Helpdesk, Admin Console, four
response-state treatments, campus selection, document freshness controls, audit
viewer, and outage simulator.

## Run locally

From the repository root, start the FastAPI backend in one terminal:

```powershell
python -m pip install -r backend/requirements.txt
python -m uvicorn backend.main:app --reload
```

In another terminal:

```powershell
Set-Location frontend
npm ci
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).
The Vite development server proxies `/health` and `/api` to
`http://127.0.0.1:8000`, so no CORS setup is needed for local development.

Run `npm run build` in `frontend/` for the TypeScript check and production build.
Use **Mock** mode for the self-contained walkthrough or **Live API** to use the
running FastAPI server.

## API contract

The client mirrors the locked schemas in `../contracts/schemas.py` and uses:

- `GET /health`
- `POST /api/v1/query`
- `GET /api/v1/admin/docs?campus_id=...`
- `PATCH /api/v1/admin/docs/{doc_id}`
- `GET /api/v1/admin/audit?campus_id=...`

The UI accepts `cache_cleared` when supplied by the PATCH endpoint and derives
it from `cache_invalidated_count > 0` when the backend returns that count. If
neither field is present, the result stays unknown instead of showing success.
Stale responses do not include a last-known date in the shared query contract;
the UI derives a date from the campus documents already loaded, without
presenting the document as a current citation.

## Demo and production data

Mock mode is deterministic in scope and includes three fallback-link cards per
campus so all four states can be previewed without the backend. The checked-in
campus contacts and `portal.campus.edu` URLs are sample/demo values; verify and
replace them with institution-approved contacts and links before any real
deployment.

The live `data/fallback_links.json` currently contains three Hyderabad links
but only one each for Visakhapatnam and Bengaluru. The fallback UI displays the
links returned by the API and explicitly notes when fewer than three are
available; do not pad those lists with unverified links.
