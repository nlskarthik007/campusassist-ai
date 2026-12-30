import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Power,
  RefreshCw,
  Zap,
} from "lucide-react";
import type { CampusDocument, DocToggleResponse } from "@/types/contracts";
import { isDocExpired } from "@/mocks/mockData";

export function AdminDocsPanel({
  campusId,
  docs,
  isLoading,
  error,
  onToggleDoc,
  onRefresh,
  lastToggleFeedback,
}: {
  campusId: string;
  docs: CampusDocument[];
  isLoading: boolean;
  error: string | null;
  onToggleDoc: (doc: CampusDocument) => Promise<void>;
  onRefresh: () => void;
  lastToggleFeedback: DocToggleResponse | null;
}) {
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  const handleToggle = async (doc: CampusDocument) => {
    setBusyDocId(doc.doc_id);
    try {
      await onToggleDoc(doc);
    } finally {
      setBusyDocId(null);
    }
  };

  // Freshness timeline bar relative to 2025-01-01 .. 2027-12-31
  const calcFreshness = (doc: CampusDocument) => {
    const startMs = Date.parse("2025-01-01");
    const endMs = Date.parse("2027-12-31");
    const todayMs = Date.now();
    const docStart = Math.max(startMs, Date.parse(doc.effective_date));
    const docEnd = doc.expiry_date
      ? Math.min(endMs, Date.parse(doc.expiry_date))
      : endMs;
    const span = endMs - startMs;
    return {
      leftPct: ((docStart - startMs) / span) * 100,
      widthPct: Math.max(6, ((docEnd - docStart) / span) * 100),
      todayPct: Math.max(0, Math.min(100, ((todayMs - startMs) / span) * 100)),
    };
  };

  return (
    <section className="rounded-[26px] border border-[#f4ece0]/12 bg-[#1c1715] p-5 text-[#f4ece0]">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-mono-tech text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#cf8a55]">
            Knowledge Base · Document Status
          </div>
          <h3 className="font-display mt-1 text-[20px] font-semibold tracking-[-0.02em] text-white">
            Resources for <span className="text-[#e7be94]">{campusId}</span>
          </h3>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#f4ece0]/16 bg-[#28211d] px-3 py-2 text-[12px] font-medium text-[#ede3d5] transition-colors hover:bg-[#352c26] disabled:opacity-50"
        >
          <RefreshCw size={13} className={isLoading ? "animate-spin" : ""} />
          Refresh Docs
        </button>
      </header>

      {/* Prominent cache_cleared feedback banner */}
      <AnimatePresence>
        {lastToggleFeedback && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-[12.5px] ${
              lastToggleFeedback.cache_cleared === true
                ? "border-[#c3dd1f]/35 bg-[#26301b] text-[#e8f5a3]"
                : "border-[#d4a96b]/35 bg-[#33291e] text-[#f3d9b2]"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <Zap size={16} className="mt-0.5 shrink-0 text-[#c3dd1f]" />
              <div>
                <div className="font-semibold text-white">
                  Updated <span className="font-mono-tech">{lastToggleFeedback.doc.doc_id}</span>{" "}
                  → {lastToggleFeedback.doc.is_active ? "ACTIVE" : "INACTIVE"} ·{" "}
                  <span className={`rounded px-1.5 py-0.5 font-mono-tech text-[11px] font-bold ${
                    lastToggleFeedback.cache_cleared === true
                      ? "bg-[#c3dd1f] text-[#1a220d]"
                      : "bg-[#f3d9b2] text-[#3d2c17]"
                  }`}>
                    cache_cleared: {lastToggleFeedback.cache_cleared === null
                      ? "unknown"
                      : String(lastToggleFeedback.cache_cleared)}
                  </span>
                </div>
                <div className="mt-0.5 font-mono-tech text-[11px] text-[#cfe08e]">
                  invalidated_entries={lastToggleFeedback.cache_invalidated_count ?? "unknown"} ·
                  campus_cache_version={lastToggleFeedback.campus_cache_version === null
                    ? "unknown"
                    : `v${lastToggleFeedback.campus_cache_version}`} · source=
                  {lastToggleFeedback.contract_source_field}
                </div>
              </div>
            </div>
            <span className="font-mono-tech text-[10.5px] text-[#b9cb75]">
              trace: {lastToggleFeedback.trace_id.slice(0, 8)}…
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-red-400/35 bg-red-950/40 px-4 py-3 text-[13px] text-red-200">
          <AlertCircle size={15} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading ? (
        <div className="mt-6 flex items-center justify-center gap-2 py-8 text-[13px] text-[#b7aa9c]">
          <Loader2 size={16} className="animate-spin text-[#cf8a55]" />
          Loading campus circulars…
        </div>
      ) : docs.length === 0 ? (
        <div className="dot-matrix-bg-dark mt-5 rounded-2xl border border-[#f4ece0]/10 bg-[#15110f] px-5 py-8 text-center">
          <FileText size={22} className="mx-auto text-[#9a8e82]" />
          <p className="mt-2.5 text-[14px] font-semibold text-white">
            No circulars loaded for {campusId}
          </p>
          <p className="mt-1 text-[12.5px] text-[#a79a8d]">
            Queries against this campus will honestly return{" "}
            <span className="font-mono-tech text-[#f0a875]">insufficient_or_stale</span> until
            Member 2 adds active documents to <span className="font-mono-tech">data/sample_docs.json</span>.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {docs.map((doc) => {
            const expired = isDocExpired(doc);
            const busy = busyDocId === doc.doc_id;
            const range = calcFreshness(doc);

            return (
              <div
                key={doc.doc_id}
                className="rounded-2xl border border-[#f4ece0]/10 bg-[#241d1a] p-4 transition-colors hover:border-[#cf8a55]/35"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tech text-[11px] font-semibold text-[#e6ba8f]">
                        {doc.doc_id}
                      </span>
                      <span className="rounded-full bg-white/8 px-2 py-0.5 font-mono-tech text-[10px] text-[#cec2b4]">
                        v{doc.version}
                      </span>
                      {expired ? (
                        <span className="rounded-full bg-[#b44318]/30 px-2 py-0.5 text-[10.5px] font-semibold text-[#ffb38f]">
                          Expired ({doc.expiry_date})
                        </span>
                      ) : doc.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#2e7d5b]/28 px-2 py-0.5 text-[10.5px] font-semibold text-[#8fe2b8]">
                          <CheckCircle2 size={10} /> Fresh &amp; Active
                        </span>
                      ) : (
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#b8ada0]">
                          Disabled by Admin
                        </span>
                      )}
                    </div>

                    <h4 className="mt-1.5 text-[14.5px] font-semibold text-white">
                      {doc.title}
                    </h4>
                    <p className="mt-1 text-[12px] text-[#b4a79a]">
                      {doc.department} ·{" "}
                      <span className="inline-flex items-center gap-1 font-mono-tech">
                        <CalendarClock size={11} />
                        {doc.effective_date} → {doc.expiry_date ?? "Open"}
                      </span>
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${doc.title}`}
                      className="grid size-9 place-items-center rounded-xl border border-[#f4ece0]/14 bg-[#1a1513] text-[#c7baa9] transition-colors hover:text-white"
                    >
                      <ExternalLink size={14} />
                    </a>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggle(doc)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-all active:scale-[0.98] disabled:opacity-50 ${
                        doc.is_active
                          ? "border border-[#f0a875]/35 bg-[#3a261b] text-[#f9c9a2] hover:bg-[#4a3021]"
                          : "bg-[#c3dd1f] text-[#1a220d] hover:bg-[#d2ea3a]"
                      }`}
                    >
                      {busy ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Power size={13} />
                      )}
                      {doc.is_active ? "Deactivate & Clear Cache" : "Re-activate"}
                    </button>
                  </div>
                </div>

                {/* Freshness timeline bar (inspired by Signal Matrix RangeRow) */}
                <div className="mt-3.5">
                  <div className="relative h-2 w-full rounded-full bg-white/8">
                    <span
                      aria-hidden
                      className="absolute inset-y-0 rounded-full"
                      style={{
                        left: `${range.leftPct}%`,
                        width: `${range.widthPct}%`,
                        background: expired
                          ? "rgba(218, 108, 66, 0.55)"
                          : doc.is_active
                            ? "rgba(195, 221, 31, 0.62)"
                            : "rgba(180, 170, 160, 0.3)",
                      }}
                    />
                    <span
                      aria-hidden
                      title="Today"
                      className="absolute top-1/2 block h-3.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white"
                      style={{ left: `${range.todayPct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between font-mono-tech text-[9.5px] text-[#9b8f82]">
                    <span>2025</span>
                    <span>Today</span>
                    <span>2027</span>
                  </div>
                </div>

                <p className="mt-2.5 line-clamp-2 text-[12px] leading-relaxed text-[#a99c8e]">
                  {doc.content}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
