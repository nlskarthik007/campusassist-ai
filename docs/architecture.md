# Architecture & Resilience Specification

**Owner:** Member 1 (`feat/backend-resilience`)

> Placeholder document — flesh out with final diagrams, SLAs, and runbooks on `feat/backend-resilience`.

## Sections to Complete
1. **System Architecture Diagram** (Client -> FastAPI -> Version-Aware Cache / Circuit Breaker -> AI Retrieval Pipeline -> Audit Log / DLQ)
2. **Load & Latency Targets** (cache-hit p95, uncached retrieval p95, circuit-breaker trip threshold)
3. **Cache Invalidation Flow** (`PATCH /api/v1/admin/docs/{doc_id}` -> per-campus version bump & eviction)
4. **Dead-Letter Queue (DLQ) & Audit Persistence** (replacing in-memory `AuditLogger` for production)
5. **Multi-Campus Isolation Boundaries** (campus allow-list, keyed caches, scoped doc queries)
