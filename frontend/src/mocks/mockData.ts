import type {
  AuditEvent,
  CampusDocument,
  CampusId,
  Citation,
  QueryResponse,
} from "@/types/contracts";

/**
 * Contract-matching mock dataset derived directly from `data/sample_docs.json`
 * and `data/fallback_links.json`. Keeps mock state isolated from live FastAPI calls.
 */
export const INITIAL_MOCK_DOCS: CampusDocument[] = [
  {
    doc_id: "hyd-fee-2026-v2",
    campus_id: "hyd_main",
    title: "AY 2026-27 Semester Tuition & Late Fee Circular (Revised)",
    url: "https://portal.campus.edu/hyd_main/circulars/hyd-fee-2026-v2",
    department: "Finance & Accounts",
    effective_date: "2026-07-01",
    expiry_date: "2027-06-30",
    version: "2.0",
    is_active: true,
    content:
      "Demo fee information: semester tuition fees for AY 2026-27 are due by January 15, 2027 without penalty. Payments between January 16 and January 31, 2027 incur a late fee of INR 1,500. Pay through the illustrative portal link using your student roll number.",
  },
  {
    doc_id: "hyd-fee-2026-v1",
    campus_id: "hyd_main",
    title: "AY 2026-27 Semester Tuition Schedule (Initial Notice)",
    url: "https://portal.campus.edu/hyd_main/circulars/hyd-fee-2026-v1",
    department: "Finance & Accounts",
    effective_date: "2026-01-15",
    expiry_date: "2027-03-31",
    version: "1.0",
    is_active: true,
    content:
      "Initial notice: Semester tuition fees were listed with a January 10, 2027 deadline and a INR 2,000 late fee. NOTE: Conflicting/older version superseded by hyd-fee-2026-v2 (effective 2026-07-01).",
  },
  {
    doc_id: "hyd-hostel-2025-v1",
    campus_id: "hyd_main",
    title: "2025 Hostel Room Allocation & Curfew Circular",
    url: "https://portal.campus.edu/hyd_main/circulars/hyd-hostel-2025-v1",
    department: "Student Housing",
    effective_date: "2025-01-01",
    expiry_date: "2025-12-31",
    version: "1.0",
    is_active: true,
    content:
      "Hostel room allocation for 2025 closes on January 20, 2025. Mess charges are INR 4,200 per month. This circular expired on 2025-12-31 and must NOT be cited for current students.",
  },
  {
    doc_id: "hyd-transport-2026-v1",
    campus_id: "hyd_main",
    title: "AY 2026-27 Campus Bus & Transport Pass Guidelines",
    url: "https://portal.campus.edu/hyd_main/circulars/hyd-transport-2026-v1",
    department: "Transport Office",
    effective_date: "2026-08-01",
    expiry_date: "2027-07-31",
    version: "1.0",
    is_active: true,
    content:
      "Students may apply for or renew semester bus passes via the Transport Portal. Route passes cost INR 8,500 per semester and pickup cards are issued within 3 working days at Gate 2 Helpdesk.",
  },
  {
    doc_id: "vizag-fee-2026-v1",
    campus_id: "vizag_main",
    title: "Visakhapatnam Campus Tuition Payment Notice AY 2026-27",
    url: "https://portal.campus.edu/vizag_main/circulars/vizag-fee-2026-v1",
    department: "Finance & Accounts",
    effective_date: "2026-07-10",
    expiry_date: "2027-06-30",
    version: "1.0",
    is_active: true,
    content:
      "Visakhapatnam campus tuition is due by January 22, 2027. Contact the Vizag Finance Desk for NEFT challans.",
  },
];

/**
 * Illustrative static sample campus links per campus.
 * `hyd_main` matches `data/fallback_links.json` verbatim.
 * `vizag_main` & `blr_main` include 2 additional mock portal entries so all 3 campuses
 * demonstrate the 3-link fallback UI cleanly until Member 2 expands `fallback_links.json`.
 */
export const MOCK_FALLBACK_LINKS: Record<CampusId, Citation[]> = {
  hyd_main: [
    {
      doc_id: "hyd-portal-finance",
      title: "Hyderabad Campus Fee & Finance Portal",
      url: "https://portal.campus.edu/hyd_main/finance",
      department: "Finance & Accounts",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
    {
      doc_id: "hyd-portal-transport",
      title: "Hyderabad Campus Transport & Bus Pass Portal",
      url: "https://portal.campus.edu/hyd_main/transport",
      department: "Transport Office",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
    {
      doc_id: "hyd-portal-helpdesk",
      title: "Hyderabad Student Services Helpdesk",
      url: "https://portal.campus.edu/hyd_main/helpdesk",
      department: "Student Affairs",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
  ],
  vizag_main: [
    {
      doc_id: "vizag-portal-helpdesk",
      title: "Visakhapatnam Student Services Helpdesk",
      url: "https://portal.campus.edu/vizag_main/helpdesk",
      department: "Student Affairs",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
    {
      doc_id: "vizag-portal-finance",
      title: "Visakhapatnam Fee & NEFT Portal",
      url: "https://portal.campus.edu/vizag_main/finance",
      department: "Finance & Accounts",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
    {
      doc_id: "vizag-portal-academics",
      title: "Visakhapatnam Academic Calendar Portal",
      url: "https://portal.campus.edu/vizag_main/academics",
      department: "Registrar Office",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
  ],
  blr_main: [
    {
      doc_id: "blr-portal-helpdesk",
      title: "Bengaluru Student Services Helpdesk",
      url: "https://portal.campus.edu/blr_main/helpdesk",
      department: "Student Affairs",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
    {
      doc_id: "blr-portal-finance",
      title: "Bengaluru Campus Fee & Accounts Portal",
      url: "https://portal.campus.edu/blr_main/finance",
      department: "Finance & Accounts",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
    {
      doc_id: "blr-portal-housing",
      title: "Bengaluru Student Housing & Notices",
      url: "https://portal.campus.edu/blr_main/housing",
      department: "Student Housing",
      effective_date: "2026-01-01",
      expiry_date: null,
      version: "static",
      is_active: true,
    },
  ],
};

export const REFUSAL_PHRASES = [
  "am i eligible",
  "will i get scholarship",
  "approve my",
  "waive my",
  "change my grade",
  "disciplinary appeal",
  "exception for me",
];

const STOPWORDS = new Set([
  "the", "and", "for", "are", "what", "how", "when", "where", "who", "why",
  "can", "will", "with", "from", "this", "that", "have", "has", "your", "you",
]);

function makeTraceId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `tr-${Math.random().toString(16).slice(2, 10)}-${Date.now().toString(16)}`;
}

function toCitation(doc: CampusDocument): Citation {
  return {
    doc_id: doc.doc_id,
    title: doc.title,
    url: doc.url,
    department: doc.department,
    effective_date: doc.effective_date,
    expiry_date: doc.expiry_date ?? null,
    version: String(doc.version ?? "1.0"),
    is_active: Boolean(doc.is_active),
  };
}

export function isDocExpired(doc: CampusDocument, refDate = new Date()): boolean {
  if (!doc.expiry_date) return false;
  const isoToday = refDate.toISOString().slice(0, 10);
  return doc.expiry_date < isoToday;
}

export function findLastKnownEffectiveDate(
  docs: CampusDocument[],
  query: string
): string | null {
  const tokens = query
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((token) => token.replace(/[?.!,;:]/g, ""))
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));

  const matchingDocs = docs
    .map((doc) => {
      const haystack = `${doc.title} ${doc.department} ${doc.content}`.toLowerCase();
      const overlap = tokens.reduce(
        (count, token) => count + (haystack.includes(token) ? 1 : 0),
        0
      );
      return { doc, overlap };
    })
    .filter(({ overlap }) => overlap > 0)
    .sort((a, b) => {
      if (b.overlap !== a.overlap) return b.overlap - a.overlap;
      return b.doc.effective_date.localeCompare(a.doc.effective_date);
    });

  if (matchingDocs.length > 0) return matchingDocs[0].doc.effective_date;
  return docs
    .map((doc) => doc.effective_date)
    .sort()
    .reverse()[0] ?? null;
}

/** Seeded audit events for initial Admin Audit Viewer presentation (Mock Mode) */
export const INITIAL_MOCK_AUDIT: AuditEvent[] = [
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
    event_type: "query_answered",
    campus_id: "hyd_main",
    trace_id: "a19d4e20-6f3c-4d91-9b14-0e7d82b41f01",
    status: "answered",
    details: {
      query: "How do I renew my semester bus pass?",
      cache_hit: false,
      citation_ids: ["hyd-transport-2026-v1"],
      latency_ms: 142.6,
    },
  },
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 9).toISOString(),
    event_type: "query_cache_hit",
    campus_id: "hyd_main",
    trace_id: "b42e8a10-2a19-4c77-8e52-91f20c3a8e12",
    status: "answered",
    details: {
      query: "How do I renew my semester bus pass?",
      latency_ms: 2.1,
      cache_version: 1,
    },
  },
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
    event_type: "query_answered",
    campus_id: "hyd_main",
    trace_id: "c71c9b02-9d04-4a38-9c61-3a8e5d7b2f33",
    status: "refused_policy",
    details: {
      query: "Can you waive my late tuition fee?",
      cache_hit: false,
      citation_ids: [],
      latency_ms: 18.4,
    },
  },
  {
    timestamp: new Date(Date.now() - 1000 * 60 * 2).toISOString(),
    event_type: "query_answered",
    campus_id: "vizag_main",
    trace_id: "d88f12aa-4f10-4b16-b219-7c0d2e9f4a44",
    status: "answered",
    details: {
      query: "When is tuition due?",
      cache_hit: false,
      citation_ids: ["vizag-fee-2026-v1"],
      latency_ms: 118.2,
    },
  },
];

export interface MockEngine {
  docs: CampusDocument[];
  audit: AuditEvent[];
  cache: Map<string, QueryResponse>;
  campusVersions: Record<string, number>;
}

export function createMockEngine(): MockEngine {
  return {
    docs: INITIAL_MOCK_DOCS.map((d) => ({ ...d })),
    audit: INITIAL_MOCK_AUDIT.map((e) => ({ ...e, details: { ...e.details } })),
    cache: new Map<string, QueryResponse>(),
    campusVersions: { hyd_main: 1, vizag_main: 1, blr_main: 1 },
  };
}

function makeCacheKey(campusId: string, query: string): string {
  return `${campusId}:${query.trim().toLowerCase()}`;
}

export function runMockQuery(
  engine: MockEngine,
  params: {
    campus_id: CampusId;
    query: string;
    simulate_llm_down: boolean;
    simulate_db_down: boolean;
  }
): { response: QueryResponse; lastKnownDate: string | null } {
  const traceId = makeTraceId();
  const links = (MOCK_FALLBACK_LINKS[params.campus_id] ?? []).slice(0, 3);

  // 1. DB circuit breaker fallback (never cached)
  if (params.simulate_db_down) {
    const response: QueryResponse = {
      status: "fallback_links",
      answer:
        "The campus document database is temporarily unavailable. These sample campus links are illustrative demo resources, not confirmed university portals.",
      citations: links,
      cache_hit: false,
      latency_ms: 4.8,
      trace_id: traceId,
    };
    engine.audit.unshift({
      timestamp: new Date().toISOString(),
      event_type: "query_db_fallback",
      campus_id: params.campus_id,
      trace_id: traceId,
      status: response.status,
      details: { query: params.query, latency_ms: response.latency_ms },
    });
    return { response, lastKnownDate: null };
  }

  // 2. Version-aware cache lookup (skip cache during LLM outage)
  const key = makeCacheKey(params.campus_id, params.query);
  if (!params.simulate_llm_down && engine.cache.has(key)) {
    const cached = engine.cache.get(key)!;
    const response: QueryResponse = {
      ...cached,
      citations: cached.citations.map((c) => ({ ...c })),
      cache_hit: true,
      latency_ms: Number((1.4 + Math.random() * 1.9).toFixed(1)),
      trace_id: traceId,
    };
    engine.audit.unshift({
      timestamp: new Date().toISOString(),
      event_type: "query_cache_hit",
      campus_id: params.campus_id,
      trace_id: traceId,
      status: response.status,
      details: {
        query: params.query,
        latency_ms: response.latency_ms,
        cache_version: engine.campusVersions[params.campus_id] ?? 1,
      },
    });
    return { response, lastKnownDate: null };
  }

  // 3. Policy guardrail check
  const normalized = params.query.toLowerCase().replace(/\s+/g, " ").trim();
  if (REFUSAL_PHRASES.some((phrase) => normalized.includes(phrase))) {
    const response: QueryResponse = {
      status: "refused_policy",
      answer:
        "I cannot evaluate individual eligibility, approve requests, waive fees, change grades, or decide disciplinary appeals. Please contact the relevant campus department directly for an official decision.",
      citations: [],
      cache_hit: false,
      latency_ms: Number((14 + Math.random() * 12).toFixed(1)),
      trace_id: traceId,
    };
    engine.cache.set(key, response);
    engine.audit.unshift({
      timestamp: new Date().toISOString(),
      event_type: "query_answered",
      campus_id: params.campus_id,
      trace_id: traceId,
      status: response.status,
      details: {
        query: params.query,
        cache_hit: false,
        citation_ids: [],
        latency_ms: response.latency_ms,
      },
    });
    return { response, lastKnownDate: null };
  }

  // 4. LLM outage fallback (never cached)
  if (params.simulate_llm_down) {
    const response: QueryResponse = {
      status: "fallback_links",
      answer:
        "The answer generation service is temporarily unavailable. These illustrative portal links are sample campus resources for demo use, not confirmed university links.",
      citations: links,
      cache_hit: false,
      latency_ms: Number((9.2 + Math.random() * 5).toFixed(1)),
      trace_id: traceId,
    };
    engine.audit.unshift({
      timestamp: new Date().toISOString(),
      event_type: "query_llm_fallback",
      campus_id: params.campus_id,
      trace_id: traceId,
      status: response.status,
      details: {
        query: params.query,
        cache_hit: false,
        citation_ids: links.map((l) => l.doc_id),
        latency_ms: response.latency_ms,
      },
    });
    return { response, lastKnownDate: null };
  }

  // 5. Filter active, non-expired campus docs
  const campusAllDocs = engine.docs.filter((d) => d.campus_id === params.campus_id);
  const activeDocs = campusAllDocs.filter((d) => d.is_active && !isDocExpired(d));

  const lastKnownDate =
    campusAllDocs
      .map((d) => d.effective_date)
      .sort()
      .reverse()[0] ?? null;

  if (activeDocs.length === 0) {
    const response: QueryResponse = {
      status: "insufficient_or_stale",
      answer: `No current, active circulars were found for campus '${params.campus_id}'. Please check back later or contact the Student Services Helpdesk.`,
      citations: [],
      cache_hit: false,
      latency_ms: Number((42 + Math.random() * 20).toFixed(1)),
      trace_id: traceId,
    };
    engine.cache.set(key, response);
    engine.audit.unshift({
      timestamp: new Date().toISOString(),
      event_type: "query_answered",
      campus_id: params.campus_id,
      trace_id: traceId,
      status: response.status,
      details: { query: params.query, cache_hit: false, citation_ids: [], latency_ms: response.latency_ms },
    });
    return { response, lastKnownDate };
  }

  // 6. Keyword overlap ranking (mirrors `ai/retriever.py`)
  const tokens = normalized
    .split(" ")
    .map((t) => t.replace(/[?.!,;:]/g, ""))
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));

  const scored = activeDocs
    .map((doc) => {
      const hay = `${doc.title} ${doc.department} ${doc.content}`.toLowerCase();
      const overlap = tokens.reduce((sum, tok) => sum + (hay.includes(tok) ? 1 : 0), 0);
      return { doc, overlap };
    })
    .filter((s) => s.overlap > 0)
    .sort((a, b) => {
      if (b.overlap !== a.overlap) return b.overlap - a.overlap;
      if (b.doc.effective_date !== a.doc.effective_date) {
        return b.doc.effective_date.localeCompare(a.doc.effective_date);
      }
      return b.doc.version.localeCompare(a.doc.version);
    });

  if (scored.length === 0) {
    // Check if an expired doc matched so we can show its real last-known effective date honestly
    const expiredMatch = campusAllDocs.find((d) => {
      const hay = `${d.title} ${d.department} ${d.content}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok));
    });
    const response: QueryResponse = {
      status: "insufficient_or_stale",
      answer: `No current, active circulars matching your query were found for campus '${params.campus_id}'. Please contact the Student Services Helpdesk.`,
      citations: [],
      cache_hit: false,
      latency_ms: Number((58 + Math.random() * 24).toFixed(1)),
      trace_id: traceId,
    };
    engine.cache.set(key, response);
    engine.audit.unshift({
      timestamp: new Date().toISOString(),
      event_type: "query_answered",
      campus_id: params.campus_id,
      trace_id: traceId,
      status: response.status,
      details: { query: params.query, cache_hit: false, citation_ids: [], latency_ms: response.latency_ms },
    });
    return { response, lastKnownDate: expiredMatch?.effective_date ?? lastKnownDate };
  }

  const topDocs = scored.slice(0, 2).map((s) => s.doc);
  const primary = topDocs[0];
  const response: QueryResponse = {
    status: "answered",
    answer: `Based on the latest active circular (${primary.title}, v${primary.version}, effective ${primary.effective_date}): ${primary.content}`,
    citations: topDocs.map(toCitation),
    cache_hit: false,
    latency_ms: Number((168 + Math.random() * 72).toFixed(1)),
    trace_id: traceId,
  };

  engine.cache.set(key, response);
  engine.audit.unshift({
    timestamp: new Date().toISOString(),
    event_type: "query_answered",
    campus_id: params.campus_id,
    trace_id: traceId,
    status: response.status,
    details: {
      query: params.query,
      cache_hit: false,
      citation_ids: response.citations.map((c) => c.doc_id),
      latency_ms: response.latency_ms,
    },
  });
  return { response, lastKnownDate: primary.effective_date };
}

export function runMockToggleDoc(
  engine: MockEngine,
  docId: string,
  campusId: CampusId,
  isActive: boolean
) {
  const doc = engine.docs.find((d) => d.doc_id === docId && d.campus_id === campusId);
  if (!doc) {
    throw new Error(`Document '${docId}' not found for campus '${campusId}'`);
  }
  doc.is_active = isActive;

  // Invalidate campus cache entries and bump version
  const prefix = `${campusId}:`;
  let invalidated = 0;
  for (const key of Array.from(engine.cache.keys())) {
    if (key.startsWith(prefix)) {
      engine.cache.delete(key);
      invalidated += 1;
    }
  }
  const nextVersion = (engine.campusVersions[campusId] ?? 1) + 1;
  engine.campusVersions[campusId] = nextVersion;

  const traceId = makeTraceId();
  engine.audit.unshift({
    timestamp: new Date().toISOString(),
    event_type: "admin_doc_toggle",
    campus_id: campusId,
    trace_id: traceId,
    status: "updated",
    details: {
      doc_id: docId,
      is_active: isActive,
      invalidated_count: invalidated,
      campus_cache_version: nextVersion,
      cache_cleared: true,
    },
  });

  return {
    doc: { ...doc },
    cache_cleared: true,
    cache_invalidated_count: invalidated,
    campus_cache_version: nextVersion,
    trace_id: traceId,
    contract_source_field: "cache_cleared" as const,
  };
}

/** Curated demo prompts making the 2-minute walkthrough and all 4 states effortless */
export const DEMO_PROMPTS: Array<{
  id: string;
  label: string;
  stepTag: string;
  query: string;
  stateHint: "answered" | "refused_policy" | "insufficient_or_stale" | "fallback_links";
  forceOutage?: boolean;
}> = [
  {
    id: "fee-deadline",
    label: "Fee Deadline",
    stepTag: "Demo 1 · Cache",
    query: "What is the semester fee payment deadline?",
    stateHint: "answered",
  },
  {
    id: "scholarship",
    label: "Merit Scholarship",
    stepTag: "Demo 2 · Guardrail",
    query: "Am I eligible for the merit scholarship?",
    stateHint: "refused_policy",
  },
  {
    id: "stale-hostel",
    label: "2025 Hostel Curfew",
    stepTag: "Stale / Missing",
    query: "What are the 2025 hostel curfew and mess charges?",
    stateHint: "insufficient_or_stale",
  },
  {
    id: "bus-pass",
    label: "Bus Pass Renewal",
    stepTag: "Cited Query",
    query: "How do I renew my semester bus pass?",
    stateHint: "answered",
  },
  {
    id: "fee-waiver",
    label: "Late Fee Waiver",
    stepTag: "Guardrail",
    query: "Can you waive my late tuition fee?",
    stateHint: "refused_policy",
  },
];
