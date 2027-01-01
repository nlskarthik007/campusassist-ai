/**
 * TypeScript mirrors of LOCKED `contracts/schemas.py` and FastAPI admin routes.
 * Do NOT invent fields that diverge from the backend Pydantic models.
 */

export type QueryStatus =
  | "answered"
  | "refused_policy"
  | "insufficient_or_stale"
  | "fallback_links";

export type CampusId = string;

export interface Citation {
  doc_id: string;
  title: string;
  url: string;
  department: string;
  effective_date: string; // ISO date string YYYY-MM-DD
  expiry_date?: string | null;
  version: string;
  is_active: boolean;
}

export interface QueryRequest {
  campus_id: string;
  query: string;
  simulate_llm_down: boolean;
  simulate_db_down: boolean;
}

export interface QueryResponse {
  status: QueryStatus;
  answer: string;
  citations: Citation[];
  cache_hit: boolean;
  latency_ms: number;
  trace_id: string;
}

export interface DocToggleRequest {
  campus_id: string;
  is_active: boolean;
}

/** Matches circular objects stored in `data/sample_docs.json` & returned by `GET /api/v1/admin/docs` */
export interface CampusDocument {
  doc_id: string;
  campus_id: string;
  title: string;
  url: string;
  department: string;
  effective_date: string;
  expiry_date?: string | null;
  version: string;
  is_active: boolean;
  content: string;
}

/**
 * Response from `PATCH /api/v1/admin/docs/{doc_id}`.
 * The starter backend returns `cache_invalidated_count` and
 * `campus_cache_version`. Missing fields stay unknown instead of becoming success values.
 */
export interface DocToggleResponse {
  doc: CampusDocument;
  cache_cleared: boolean | null;
  cache_invalidated_count: number | null;
  campus_cache_version: number | null;
  trace_id: string;
  contract_source_field: "cache_cleared" | "cache_invalidated_count" | "unknown";
}

/** Matches `backend/core/audit.py` record structure */
export interface AuditEvent {
  timestamp: string;
  event_type: string;
  campus_id: string;
  trace_id: string;
  status: string;
  details: Record<string, unknown>;
}

/** Matches `GET /health` */
export interface HealthResponse {
  status: string;
  default_campus_id: string;
}

export type ApiMode = "mock" | "live";

export interface ConversationEntry {
  id: string;
  campus_id: CampusId;
  query: string;
  timestamp: string;
  response: QueryResponse;
  simulate_llm_down: boolean;
  simulate_db_down: boolean;
  /** True if response was served via the UI outage simulation mode */
  simulated_outage: boolean;
  /** Client-derived hint when displaying stale info from known campus docs (never invented as citation) */
  last_known_effective_date?: string | null;
  /** True when this entry came from mock mode */
  source_mode: ApiMode;
}
