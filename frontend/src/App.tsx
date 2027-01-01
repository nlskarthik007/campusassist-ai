import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Database,
  LayoutDashboard,
  Menu,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import type {
  ApiMode,
  AuditEvent,
  CampusDocument,
  CampusId,
  Citation,
  ConversationEntry,
  DocToggleResponse,
  HealthResponse,
  QueryStatus,
} from "@/types/contracts";
import { apiClient } from "@/api/client";
import { CAMPUSES, getCampusMeta } from "@/data/campuses";
import { findLastKnownEffectiveDate, isDocExpired } from "@/mocks/mockData";
import { CampusSelector } from "@/components/CampusSelector";
import { OutageSimulatorControl } from "@/components/OutageSimulator";
import { CitationDrawer } from "@/components/CitationDrawer";
import { StudentView } from "@/views/StudentView";
import { AdminView } from "@/views/AdminView";

type AppTab = "student" | "admin";

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("student");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [campusId, setCampusId] = useState<CampusId>(CAMPUSES[0].id);
  const [apiMode, setApiMode] = useState<ApiMode>("mock");

  // Outage simulation flags passed directly to `POST /api/v1/query`
  const [simulateLlmDown, setSimulateLlmDown] = useState(false);
  const [simulateDbDown, setSimulateDbDown] = useState(false);

  // Conversation state
  const [entries, setEntries] = useState<ConversationEntry[]>([]);
  const [queryLoading, setQueryLoading] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);

  // Admin & Health state
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLatencyMs, setHealthLatencyMs] = useState(1.2);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [docs, setDocs] = useState<CampusDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [lastToggleFeedback, setLastToggleFeedback] = useState<DocToggleResponse | null>(null);
  const [campusCacheVersion, setCampusCacheVersion] = useState<number | null>(1);

  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [scopeAllAudit, setScopeAllAudit] = useState(false);

  // Modals / Drawers
  const [selectedCitation, setSelectedCitation] = useState<Citation | null>(null);
  const [escalatedEntry, setEscalatedEntry] = useState<ConversationEntry | null>(null);

  const campus = getCampusMeta(campusId);

  const refreshHealth = useCallback(async () => {
    const res = await apiClient.checkHealth(apiMode);
    setHealthLatencyMs(res.latencyMs);
    setHealth(res.data ?? null);
    setHealthError(res.ok ? null : res.error ?? "Backend health check returned an unhealthy status");
  }, [apiMode]);

  const refreshDocs = useCallback(async () => {
    setDocsLoading(true);
    setDocsError(null);
    try {
      const list = await apiClient.listDocs(apiMode, campusId);
      setDocs(list);
      if (apiMode === "mock") {
        setCampusCacheVersion(apiClient.getMockCampusVersion(campusId));
      } else {
        setCampusCacheVersion(null);
      }
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : "Failed to load documents");
      setDocs([]);
    } finally {
      setDocsLoading(false);
    }
  }, [apiMode, campusId]);

  const refreshAudit = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const list = await apiClient.listAudit(apiMode, scopeAllAudit ? undefined : campusId);
      setAuditEvents(list);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : "Failed to load audit events");
      setAuditEvents([]);
    } finally {
      setAuditLoading(false);
    }
  }, [apiMode, campusId, scopeAllAudit]);

  useEffect(() => {
    refreshHealth();
    refreshDocs();
    refreshAudit();
  }, [refreshHealth, refreshDocs, refreshAudit]);

  const handleSubmitQuery = async (
    queryText: string,
    overrides?: { llmDown?: boolean; dbDown?: boolean }
  ) => {
    const llm = overrides?.llmDown ?? simulateLlmDown;
    const db = overrides?.dbDown ?? simulateDbDown;

    setQueryLoading(true);
    setQueryError(null);

    try {
      const { response, lastKnownDate } = await apiClient.query(apiMode, {
        campus_id: campusId,
        query: queryText,
        simulate_llm_down: llm,
        simulate_db_down: db,
      });
      const lastKnownEffectiveDate =
        lastKnownDate ??
        (response.status === "insufficient_or_stale"
          ? findLastKnownEffectiveDate(
              docs.filter((doc) => doc.campus_id === campusId),
              queryText
            )
          : null);

      const entry: ConversationEntry = {
        id: `${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        campus_id: campusId,
        query: queryText,
        timestamp: new Date().toISOString(),
        response,
        simulate_llm_down: llm,
        simulate_db_down: db,
        simulated_outage: llm || db,
        last_known_effective_date: lastKnownEffectiveDate,
        source_mode: apiMode,
      };
      setEntries((prev) => [entry, ...prev]);
      refreshAudit();
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : "Query request failed");
    } finally {
      setQueryLoading(false);
    }
  };

  const handlePreviewState = (status: QueryStatus) => {
    if (status === "answered") {
      handleSubmitQuery("What is the semester fee payment deadline?", {
        llmDown: false,
        dbDown: false,
      });
    } else if (status === "refused_policy") {
      handleSubmitQuery("Am I eligible for the merit scholarship?", {
        llmDown: false,
        dbDown: false,
      });
    } else if (status === "insufficient_or_stale") {
      handleSubmitQuery("What are the 2025 hostel curfew and mess charges?", {
        llmDown: false,
        dbDown: false,
      });
    } else {
      handleSubmitQuery("Where can I pay my semester fees?", {
        llmDown: true,
        dbDown: false,
      });
    }
  };

  const handleToggleDoc = async (doc: CampusDocument) => {
    try {
      const result = await apiClient.toggleDoc(apiMode, doc.doc_id, {
        campus_id: campusId,
        is_active: !doc.is_active,
      });
      setDocsError(null);
      setLastToggleFeedback(result);
      setCampusCacheVersion(result.campus_cache_version);
      await Promise.all([refreshDocs(), refreshAudit()]);
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : "Document update failed");
    }
  };

  const handleResetDemo = () => {
    if (apiMode === "mock") {
      apiClient.resetMock();
    }
    setEntries([]);
    setSimulateLlmDown(false);
    setSimulateDbDown(false);
    setLastToggleFeedback(null);
    setQueryError(null);
    refreshDocs();
    refreshAudit();
    refreshHealth();
  };

  const activeDocCount = docs.filter((d) => d.is_active && !isDocExpired(d)).length;
  const recentQueries = entries.slice(0, 4);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#171311] text-[#f2eae0]">
      {/* Brand header */}
      <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-5">
        <div className="flex items-center gap-2.5">
          <span
            className="grid size-9 place-items-center rounded-xl text-[#1a1614] shadow-md"
            style={{
              background: "linear-gradient(135deg, #f3d4aa 0%, #cf8a55 100%)",
            }}
          >
            <Sparkles size={17} strokeWidth={2.2} />
          </span>
          <div>
            <div className="font-display text-[15.5px] font-bold leading-tight tracking-[-0.02em] text-white">
              CampusAssist AI
            </div>
            <div className="font-mono-tech text-[10px] uppercase tracking-[0.11em] text-[#b4a697]">
              Multi-Campus Helpdesk
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="grid size-8 place-items-center rounded-lg text-[#b3a698] hover:bg-white/8 hover:text-white lg:hidden"
        >
          <X size={16} />
        </button>
      </div>

      {/* Campus Selector (shared across Student & Admin) */}
      <div className="px-3.5 pb-4">
        <div className="mb-1.5 px-1 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[#9b8f82]">
          Campus
        </div>
        <CampusSelector value={campusId} onChange={setCampusId} variant="sidebar" />
      </div>

      {/* Primary navigation */}
      <nav aria-label="Main navigation" className="space-y-1 px-3">
        <div className="mb-1.5 px-2 text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[#9b8f82]">
          Workspace
        </div>

        {(
          [
            {
              id: "student",
              label: "Student Helpdesk",
              icon: MessageSquareText,
              desc: "Q&A & citations",
            },
            {
              id: "admin",
              label: "Admin Console",
              icon: LayoutDashboard,
              desc: "Docs, audit & health",
            },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-200 ${
                active
                  ? "bg-[#f4ece0] text-[#1a1614] shadow-sm"
                  : "text-[#cfc4b6] hover:bg-white/7 hover:text-white"
              }`}
            >
              <Icon
                size={17}
                className={active ? "text-[#a46331]" : "text-[#a89b8d] group-hover:text-[#e6ba8f]"}
              />
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold leading-tight">{item.label}</div>
                <div
                  className={`text-[11px] ${active ? "text-[#5f544a]" : "text-[#928578]"}`}
                >
                  {item.desc}
                </div>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Live Outage Simulator inside sidebar (zero tab switching!) */}
      <div className="mt-5 px-3.5">
        <OutageSimulatorControl
          simulateLlmDown={simulateLlmDown}
          simulateDbDown={simulateDbDown}
          onToggleLlm={setSimulateLlmDown}
          onToggleDb={setSimulateDbDown}
          variant="sidebar"
        />
      </div>

      {/* Recent queries */}
      <div className="dark-scroll mt-5 flex-1 overflow-y-auto px-3.5">
        <div className="mb-1.5 flex items-center justify-between px-1">
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[#9b8f82]">
            Recent Queries
          </span>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset demo state"
              className="inline-flex items-center gap-1 text-[10.5px] text-[#b4a697] hover:text-white"
            >
              <RotateCcw size={10} /> Reset
            </button>
          )}
        </div>
        {recentQueries.length === 0 ? (
          <p className="px-1 text-[11.5px] leading-relaxed text-[#7e7267]">
            Run Scenario 1 or 2 to populate query history &amp; audit trail.
          </p>
        ) : (
          <ul className="space-y-1">
            {recentQueries.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    setCampusId(item.campus_id);
                    setActiveTab("student");
                    setMobileMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[12px] text-[#c8bdb0] transition-colors hover:bg-white/6 hover:text-white"
                >
                  <span
                    className="size-1.5 shrink-0 rounded-full"
                    style={{
                      background:
                        item.response.status === "answered"
                          ? "#5cb88a"
                          : item.response.status === "refused_policy"
                            ? "#eab354"
                            : item.response.status === "insufficient_or_stale"
                              ? "#df794c"
                              : "#72a6e3",
                    }}
                  />
                  <span className="truncate">{item.query}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer API Mode Switcher */}
      <div className="border-t border-[#f4ece0]/10 p-3.5">
        <div className="mb-2 flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 text-[#a79a8c]">
            <Database size={12} /> API Source
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tech text-[10.5px] text-[#c3dd1f]">
            <CheckCircle2 size={11} />
            {apiMode === "mock" ? "mock ok" : health?.status ?? "offline"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-[#f4ece0]/12 bg-[#231d19] p-1">
          <button
            type="button"
            onClick={() => setApiMode("mock")}
            className={`rounded-lg py-1.5 font-mono-tech text-[11px] font-semibold transition-colors ${
              apiMode === "mock"
                ? "bg-[#f4ece0] text-[#1a1614]"
                : "text-[#a99c8e] hover:text-white"
            }`}
          >
            Mock
          </button>
          <button
            type="button"
            onClick={() => setApiMode("live")}
            className={`rounded-lg py-1.5 font-mono-tech text-[11px] font-semibold transition-colors ${
              apiMode === "live"
                ? "bg-[#c3dd1f] text-[#1a220d]"
                : "text-[#a99c8e] hover:text-white"
            }`}
          >
            Live API
          </button>
        </div>

      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-[#ebe8e1] text-[#1a1614]">
      {/* Desktop sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-[#f4ece0]/10 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-black/55 lg:hidden"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed bottom-0 left-0 top-0 z-50 w-[280px] max-w-[85vw] lg:hidden"
            >
              {sidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar (mobile menu + persistent campus indicator) */}
        <header
          className={`sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-2.5 backdrop-blur-md transition-colors sm:px-6 ${
            activeTab === "admin"
              ? "border-[#f4ece0]/10 bg-[#14100f]/90 text-[#f4ece0]"
              : "border-[#d8d2c7] bg-[#ebe8e1]/90 text-[#1a1614]"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className={`grid size-9 shrink-0 place-items-center rounded-xl border lg:hidden ${
                activeTab === "admin"
                  ? "border-[#f4ece0]/15 bg-[#241e1b] text-white"
                  : "border-[#d3ccc0] bg-[#fbfaf7] text-[#1a1614]"
              }`}
            >
              <Menu size={17} />
            </button>

            <span
              className="size-2 shrink-0 rounded-full"
              style={{ background: campus.accent }}
            />
            <span className="truncate text-[13px] font-semibold">
              {campus.fullName}
            </span>
            <span
              className={`hidden rounded-full px-2 py-0.5 font-mono-tech text-[10.5px] sm:inline-block ${
                activeTab === "admin"
                  ? "bg-white/10 text-[#dfd4c6]"
                  : "bg-[#ded8cc] text-[#4c443c]"
              }`}
            >
              {campus.id}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Compact segmented switcher */}
            <div
              className={`inline-flex rounded-full border p-0.5 text-[12px] ${
                activeTab === "admin"
                  ? "border-[#f4ece0]/16 bg-[#221c19]"
                  : "border-[#d5cec2] bg-[#f7f4ee]"
              }`}
            >
              <button
                type="button"
                onClick={() => setActiveTab("student")}
                className={`rounded-full px-3 py-1 font-semibold transition-colors ${
                  activeTab === "student"
                    ? "bg-[#1a1614] text-[#fbfaf7]"
                    : activeTab === "admin"
                      ? "text-[#bfb2a4] hover:text-white"
                      : "text-[#61584f]"
                }`}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("admin")}
                className={`rounded-full px-3 py-1 font-semibold transition-colors ${
                  activeTab === "admin"
                    ? "bg-[#f4ece0] text-[#1a1614]"
                    : "text-[#61584f] hover:text-[#1a1614]"
                }`}
              >
                Admin
              </button>
            </div>
          </div>
        </header>

        {/* Active View */}
        <main className="flex-1">
          <AnimatePresence mode="wait">
            {activeTab === "student" ? (
              <motion.div
                key="student-view"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <StudentView
                  campusId={campusId}
                  apiMode={apiMode}
                  entries={entries}
                  isLoading={queryLoading}
                  error={queryError}
                  simulateLlmDown={simulateLlmDown}
                  simulateDbDown={simulateDbDown}
                  activeDocCount={activeDocCount}
                  onSubmitQuery={(q) => handleSubmitQuery(q)}
                  onClearHistory={() => setEntries([])}
                  onSelectCitation={setSelectedCitation}
                  onEscalateTicket={setEscalatedEntry}
                  onPreviewState={handlePreviewState}
                />
              </motion.div>
            ) : (
              <motion.div
                key="admin-view"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22 }}
              >
                <AdminView
                  campusId={campusId}
                  apiMode={apiMode}
                  health={health}
                  healthLatencyMs={healthLatencyMs}
                  healthError={healthError}
                  docs={docs}
                  docsLoading={docsLoading}
                  docsError={docsError}
                  auditEvents={auditEvents}
                  auditLoading={auditLoading}
                  auditError={auditError}
                  scopeAllAudit={scopeAllAudit}
                  simulateLlmDown={simulateLlmDown}
                  simulateDbDown={simulateDbDown}
                  lastToggleFeedback={lastToggleFeedback}
                  campusCacheVersion={campusCacheVersion}
                  onToggleLlm={setSimulateLlmDown}
                  onToggleDb={setSimulateDbDown}
                  onToggleDoc={handleToggleDoc}
                  onRefreshDocs={refreshDocs}
                  onRefreshAudit={refreshAudit}
                  onRefreshHealth={refreshHealth}
                  onToggleAuditScope={setScopeAllAudit}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>

      {/* Clickable Citation Drawer */}
      <CitationDrawer
        citation={selectedCitation}
        onClose={() => setSelectedCitation(null)}
      />

      {/* Helpdesk contact options for `insufficient_or_stale`; no ticket API exists yet. */}
      <AnimatePresence>
        {escalatedEntry && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEscalatedEntry(null)}
              className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Contact Student Services"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-32px)] max-w-[460px] -translate-x-1/2 -translate-y-1/2 rounded-[26px] border border-[#d6cfc4] bg-[#fbfaf7] p-6 text-[#1a1614] shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="inline-flex items-center gap-2 rounded-full bg-[#fce4d6] px-3 py-1 text-[11.5px] font-semibold text-[#9a3412]">
                <Ticket size={14} /> Helpdesk contact options
                </div>
                <button
                  type="button"
                  onClick={() => setEscalatedEntry(null)}
                  className="grid size-8 place-items-center rounded-full hover:bg-[#eee8dd]"
                  aria-label="Close escalation dialog"
                >
                  <X size={15} />
                </button>
              </div>
              <h3 className="font-display mt-3 text-[20px] font-semibold">
                Contact {getCampusMeta(escalatedEntry.campus_id).shortName} Student Services
              </h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#5c534a]">
                This demo cannot submit a support ticket. You can start an email to the campus
                helpdesk with the question and reference details below. The sample address is not
                verified; confirm it with your university before sending.
              </p>
              <div className="mt-3 rounded-2xl border border-[#e3ddd2] bg-[#f4f0e8] p-3.5 font-mono-tech text-[11.5px] text-[#3a312b]">
                <div>campus_id: {escalatedEntry.campus_id}</div>
                <div>trace_id: {escalatedEntry.response.trace_id}</div>
                <div className="mt-1 truncate">query: "{escalatedEntry.query}"</div>
                <div>status: {escalatedEntry.response.status}</div>
              </div>
              <div className="mt-4 flex justify-end gap-2">
                <a
                  href={`mailto:${getCampusMeta(escalatedEntry.campus_id).helpdeskEmail}?subject=${encodeURIComponent(
                    `[CampusAssist] ${escalatedEntry.query}`
                  )}&body=${encodeURIComponent(
                    `Campus: ${escalatedEntry.campus_id}\nTrace ID: ${escalatedEntry.response.trace_id}\nQuestion: ${escalatedEntry.query}`
                  )}`}
                  className="rounded-xl bg-[#b44318] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#8c3210]"
                >
                  Open Email Draft
                </a>
                <button
                  type="button"
                  onClick={() => setEscalatedEntry(null)}
                  className="rounded-xl border border-[#d6cfc4] bg-white px-4 py-2 text-[13px] font-medium text-[#4a4138] hover:bg-[#f2ede5]"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
