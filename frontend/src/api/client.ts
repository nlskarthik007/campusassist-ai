import type {
  ApiMode,
  AuditEvent,
  CampusDocument,
  CampusId,
  DocToggleRequest,
  DocToggleResponse,
  HealthResponse,
  QueryRequest,
  QueryResponse,
} from "@/types/contracts";
import {
  createMockEngine,
  runMockQuery,
  runMockToggleDoc,
  type MockEngine,
} from "@/mocks/mockData";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";

export class ApiClient {
  private mockEngine: MockEngine = createMockEngine();

  resetMock(): void {
    this.mockEngine = createMockEngine();
  }

  getMockCampusVersion(campusId: CampusId): number {
    return this.mockEngine.campusVersions[campusId] ?? 1;
  }

  async checkHealth(mode: ApiMode): Promise<{ ok: boolean; data?: HealthResponse; error?: string; latencyMs: number }> {
    const t0 = performance.now();
    if (mode === "mock") {
      return {
        ok: true,
        data: { status: "ok", default_campus_id: "hyd_main" },
        latencyMs: 1.2,
      };
    }
    try {
      const res = await fetch(`${API_BASE_URL}/health`, {
        headers: { Accept: "application/json" },
      });
      const latencyMs = Number((performance.now() - t0).toFixed(1));
      if (!res.ok) {
        return { ok: false, error: `Health check failed (${res.status})`, latencyMs };
      }
      const data = (await res.json()) as HealthResponse;
      return { ok: data.status === "ok", data, latencyMs };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "Backend unreachable",
        latencyMs: Number((performance.now() - t0).toFixed(1)),
      };
    }
  }

  async query(
    mode: ApiMode,
    payload: QueryRequest
  ): Promise<{ response: QueryResponse; lastKnownDate: string | null }> {
    if (mode === "mock") {
      // Tiny deliberate delay for non-cached calls so latency drop feels real & honest
      const isCached =
        !payload.simulate_db_down &&
        !payload.simulate_llm_down &&
        this.mockEngine.cache.has(`${payload.campus_id}:${payload.query.trim().toLowerCase()}`);
      await new Promise((r) => setTimeout(r, isCached ? 35 : 210));
      return runMockQuery(this.mockEngine, {
        campus_id: payload.campus_id as CampusId,
        query: payload.query,
        simulate_llm_down: payload.simulate_llm_down,
        simulate_db_down: payload.simulate_db_down,
      });
    }

    const res = await fetch(`${API_BASE_URL}/api/v1/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string };
        if (body.detail) detail = body.detail;
      } catch {
        // ignore JSON parse errors
      }
      throw new Error(`Query API error: ${detail}`);
    }

    const response = (await res.json()) as QueryResponse;
    return { response, lastKnownDate: null };
  }

  async listDocs(mode: ApiMode, campusId: CampusId): Promise<CampusDocument[]> {
    if (mode === "mock") {
      await new Promise((r) => setTimeout(r, 90));
      return this.mockEngine.docs
        .filter((d) => d.campus_id === campusId)
        .map((d) => ({ ...d }));
    }

    const res = await fetch(
      `${API_BASE_URL}/api/v1/admin/docs?campus_id=${encodeURIComponent(campusId)}`,
      { headers: { Accept: "application/json" } }
    );
    if (!res.ok) {
      throw new Error(`Failed to fetch documents (HTTP ${res.status})`);
    }
    return (await res.json()) as CampusDocument[];
  }

  async toggleDoc(
    mode: ApiMode,
    docId: string,
    payload: DocToggleRequest
  ): Promise<DocToggleResponse> {
    if (mode === "mock") {
      await new Promise((r) => setTimeout(r, 120));
      return runMockToggleDoc(
        this.mockEngine,
        docId,
        payload.campus_id as CampusId,
        payload.is_active
      );
    }

    const res = await fetch(
      `${API_BASE_URL}/api/v1/admin/docs/${encodeURIComponent(docId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const body = (await res.json()) as { detail?: string };
        if (body.detail) detail = body.detail;
      } catch {
        // ignore
      }
      throw new Error(`Document update failed: ${detail}`);
    }

    const raw = (await res.json()) as {
      doc: CampusDocument;
      cache_cleared?: boolean | number;
      cache_invalidated_count?: number;
      campus_cache_version?: number;
      trace_id: string;
    };

    const hasBoolCacheCleared = typeof raw.cache_cleared === "boolean";
    const hasNumCacheCleared =
      typeof raw.cache_cleared === "number" &&
      Number.isFinite(raw.cache_cleared) &&
      raw.cache_cleared >= 0;
    const hasExplicitCacheCleared = hasBoolCacheCleared || hasNumCacheCleared;
    const invalidatedCount =
      typeof raw.cache_invalidated_count === "number" &&
      Number.isFinite(raw.cache_invalidated_count) &&
      raw.cache_invalidated_count >= 0
        ? raw.cache_invalidated_count
        : hasNumCacheCleared
          ? (raw.cache_cleared as number)
          : null;
    let cacheVersion: number | null = null;
    if (
      typeof raw.campus_cache_version === "number" &&
      Number.isFinite(raw.campus_cache_version)
    ) {
      cacheVersion = raw.campus_cache_version;
    }

    return {
      doc: raw.doc,
      cache_cleared: hasBoolCacheCleared
        ? raw.cache_cleared === true
        : hasNumCacheCleared
          ? (raw.cache_cleared as number) > 0
          : invalidatedCount === null
            ? null
            : invalidatedCount > 0,
      cache_invalidated_count: invalidatedCount,
      campus_cache_version: cacheVersion,
      trace_id: raw.trace_id,
      contract_source_field: hasExplicitCacheCleared
        ? "cache_cleared"
        : invalidatedCount === null
          ? "unknown"
          : "cache_invalidated_count",
    };
  }

  async listAudit(mode: ApiMode, campusId?: CampusId): Promise<AuditEvent[]> {
    if (mode === "mock") {
      await new Promise((r) => setTimeout(r, 90));
      const events = campusId
        ? this.mockEngine.audit.filter((e) => e.campus_id === campusId)
        : this.mockEngine.audit;
      return events.map((e) => ({ ...e, details: { ...e.details } }));
    }

    const qs = campusId ? `?campus_id=${encodeURIComponent(campusId)}` : "";
    const res = await fetch(`${API_BASE_URL}/api/v1/admin/audit${qs}`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch audit events (HTTP ${res.status})`);
    }
    const events = (await res.json()) as AuditEvent[];
    return [...events].reverse(); // newest first
  }
}

export const apiClient = new ApiClient();
