import { useMemo, useState } from "react";
import {
  AlertCircle,
  Loader2,
  RefreshCw,
  ScrollText,
  Search,
} from "lucide-react";
import type { AuditEvent } from "@/types/contracts";

export function AuditViewer({
  campusId,
  events,
  isLoading,
  error,
  scopeAllCampuses,
  onToggleScope,
  onRefresh,
}: {
  campusId: string;
  events: AuditEvent[];
  isLoading: boolean;
  error: string | null;
  scopeAllCampuses: boolean;
  onToggleScope: (all: boolean) => void;
  onRefresh: () => void;
}) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (statusFilter !== "all" && ev.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ev.event_type.toLowerCase().includes(q) ||
        ev.campus_id.toLowerCase().includes(q) ||
        ev.trace_id.toLowerCase().includes(q) ||
        ev.status.toLowerCase().includes(q) ||
        JSON.stringify(ev.details).toLowerCase().includes(q)
      );
    });
  }, [events, search, statusFilter]);

  const statusColor = (status: string) => {
    if (status === "answered") return { bg: "rgba(46,125,91,0.24)", text: "#8fe2b8" };
    if (status === "refused_policy") return { bg: "rgba(217,147,36,0.24)", text: "#f7cd77" };
    if (status === "insufficient_or_stale") return { bg: "rgba(212,92,42,0.26)", text: "#ffb48f" };
    if (status === "fallback_links") return { bg: "rgba(92,146,214,0.28)", text: "#9eccfa" };
    return { bg: "rgba(195,221,31,0.2)", text: "#d9ee5a" };
  };

  return (
    <section className="rounded-[26px] border border-[#f4ece0]/12 bg-[#1c1715] p-5 text-[#f4ece0]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-tech text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#b59fd6]">
            Activity Log · GET /api/v1/admin/audit
          </div>
          <h3 className="font-display mt-1 text-[20px] font-semibold tracking-[-0.02em] text-white">
            Activity Log
          </h3>
          <p className="mt-1 max-w-[48rem] text-[11.5px] leading-relaxed text-[#b4a799]">
            Append-only in-memory audit log. Records are not guaranteed to persist after the
            application restarts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#f4ece0]/14 bg-[#27201c] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => onToggleScope(false)}
              className={`rounded-full px-3 py-1 font-mono-tech font-medium transition-colors ${
                !scopeAllCampuses
                  ? "bg-[#f4ece0] text-[#1a1614]"
                  : "text-[#b6a99b] hover:text-white"
              }`}
            >
              {campusId}
            </button>
            <button
              type="button"
              onClick={() => onToggleScope(true)}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                scopeAllCampuses
                  ? "bg-[#f4ece0] text-[#1a1614]"
                  : "text-[#b6a99b] hover:text-white"
              }`}
            >
              All campuses
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#f4ece0]/14 bg-[#27201c] px-3 py-1.5 text-[12px] font-medium text-[#ede3d5] transition-colors hover:bg-[#342b26] disabled:opacity-50"
          >
            <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </header>

      {/* Search & status filter bar */}
      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={14}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9b8e80]"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by query, trace_id, event_type, doc_id…"
            aria-label="Filter audit events"
            className="w-full rounded-xl border border-[#f4ece0]/14 bg-[#261f1c] py-2 pl-9 pr-3 text-[13px] text-white placeholder:text-[#8f8276] focus:border-[#b59fd6]/60 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by audit status"
          className="rounded-xl border border-[#f4ece0]/14 bg-[#261f1c] px-3 py-2 text-[12.5px] text-[#ede3d5] focus:border-[#b59fd6]/60 focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="answered">answered</option>
          <option value="refused_policy">refused_policy</option>
          <option value="insufficient_or_stale">insufficient_or_stale</option>
          <option value="fallback_links">fallback_links</option>
          <option value="updated">updated</option>
        </select>
      </div>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-red-400/35 bg-red-950/40 px-4 py-3 text-[13px] text-red-200">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 flex items-center justify-center gap-2 py-8 text-[13px] text-[#b7aa9c]">
          <Loader2 size={16} className="animate-spin text-[#b59fd6]" />
          Loading audit trail…
        </div>
      ) : filtered.length === 0 ? (
        <div className="dot-matrix-bg-dark mt-5 rounded-2xl border border-[#f4ece0]/10 bg-[#15110f] px-5 py-8 text-center">
          <ScrollText size={22} className="mx-auto text-[#9a8e82]" />
          <p className="mt-2.5 text-[14px] font-semibold text-white">No matching audit records</p>
          <p className="mt-1 text-[12px] text-[#a79a8d]">
            Submit a student query or toggle a document to add events to the in-memory audit log.
          </p>
        </div>
      ) : (
        <div className="dark-scroll mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[#f4ece0]/10 font-mono-tech text-[10.5px] uppercase tracking-[0.1em] text-[#9e9183]">
                <th className="pb-2.5 pr-3 font-medium">Timestamp</th>
                <th className="pb-2.5 pr-3 font-medium">Event</th>
                <th className="pb-2.5 pr-3 font-medium">Campus</th>
                <th className="pb-2.5 pr-3 font-medium">Status</th>
                <th className="pb-2.5 pr-3 font-medium">Details</th>
                <th className="pb-2.5 font-medium">Trace ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4ece0]/7">
              {filtered.map((ev, idx) => {
                const badge = statusColor(ev.status);
                const queryText = typeof ev.details.query === "string" ? ev.details.query : null;
                const docId = typeof ev.details.doc_id === "string" ? ev.details.doc_id : null;
                const latency =
                  typeof ev.details.latency_ms === "number"
                    ? `${ev.details.latency_ms.toFixed(1)} ms`
                    : null;

                return (
                  <tr
                    key={`${ev.trace_id}-${idx}`}
                    className="transition-colors hover:bg-white/4"
                  >
                    <td className="whitespace-nowrap py-3 pr-3 font-mono-tech text-[11px] text-[#b4a799]">
                      {new Date(ev.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 font-mono-tech text-[11.5px] font-medium text-[#f2eae0]">
                      {ev.event_type}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3 font-mono-tech text-[11px] text-[#d6b394]">
                      {ev.campus_id}
                    </td>
                    <td className="whitespace-nowrap py-3 pr-3">
                      <span
                        className="rounded-full px-2.5 py-0.5 font-mono-tech text-[10.5px] font-semibold"
                        style={{ background: badge.bg, color: badge.text }}
                      >
                        {ev.status}
                      </span>
                    </td>
                    <td className="max-w-[280px] truncate py-3 pr-3 text-[#c9beb2]">
                      {queryText ? (
                        <span>
                          “{queryText}”{latency ? ` · ${latency}` : ""}
                        </span>
                      ) : docId ? (
                        <span className="font-mono-tech text-[11.5px]">
                          {docId} → active={String(ev.details.is_active)}
                          {typeof ev.details.invalidated_count === "number"
                            ? ` (cleared=${ev.details.invalidated_count})`
                            : ""}
                        </span>
                      ) : (
                        <span className="font-mono-tech text-[11px]">
                          {JSON.stringify(ev.details)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-3 font-mono-tech text-[11px] text-[#9e9285]">
                      {ev.trace_id.slice(0, 12)}…
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
