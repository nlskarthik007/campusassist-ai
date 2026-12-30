import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Cpu,
  FileWarning,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  WifiOff,
  Zap,
} from "lucide-react";
import type { Citation, ConversationEntry } from "@/types/contracts";
import { FALLBACK_EXACT_MESSAGE, getCampusMeta, pickPrimaryContact } from "@/data/campuses";
import { CitationCard } from "@/components/CitationCard";

const EASE = [0.22, 1, 0.36, 1] as const;

export function ResponseStateCard({
  entry,
  previousLatencyMs,
  onSelectCitation,
  onEscalateTicket,
}: {
  entry: ConversationEntry;
  previousLatencyMs?: number | null;
  onSelectCitation: (citation: Citation) => void;
  onEscalateTicket?: (entry: ConversationEntry) => void;
}) {
  const { response } = entry;
  const campus = getCampusMeta(entry.campus_id);
  const contact = pickPrimaryContact(entry.query, entry.campus_id);
  const speedup =
    response.cache_hit && previousLatencyMs && previousLatencyMs > response.latency_ms
      ? Math.round(previousLatencyMs / Math.max(response.latency_ms, 0.5))
      : null;

  return (
    <motion.article
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: EASE }}
      className="overflow-hidden rounded-[28px] border shadow-[0_14px_40px_-24px_rgba(26,22,20,0.22)]"
      style={{
        borderColor:
          response.status === "answered"
            ? "rgba(46, 125, 91, 0.32)"
            : response.status === "refused_policy"
              ? "rgba(180, 114, 18, 0.42)"
              : response.status === "insufficient_or_stale"
                ? "rgba(196, 86, 36, 0.42)"
                : "rgba(92, 134, 186, 0.45)",
      }}
      data-status={response.status}
    >
      {/* Question prompt header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/8 bg-[#f5f2eb] px-5 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="shrink-0 rounded-full px-2.5 py-0.5 font-mono-tech text-[10.5px] font-semibold"
            style={{ background: campus.accentSoft, color: "#5f3d23" }}
          >
            {campus.code}
          </span>
          <p className="truncate text-[13.5px] font-semibold text-[#1a1614]">{entry.query}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2 font-mono-tech text-[10.5px] text-[#6d645b]">
          <span className="rounded-full border border-[#d9d3c8] bg-white/80 px-2 py-0.5 uppercase">
            {entry.source_mode}
          </span>
          <span>
            {new Date(entry.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </span>
        </div>
      </div>

      {/* STATE 1: ANSWERED (Green / Neutral) */}
      {response.status === "answered" && (
        <div className="bg-[#fbfaf7] p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2e7d5b]/30 bg-[#e6f3ec] px-3 py-1 text-[12px] font-semibold text-[#1b573e]">
              <CheckCircle2 size={14} />
              <span>Answer based on demo resources</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                  response.cache_hit
                    ? "bg-[#1a1614] text-[#c3dd1f]"
                    : "border border-[#d8d2c7] bg-[#f2eee7] text-[#5c544b]"
                }`}
              >
                {response.cache_hit ? <Zap size={12} /> : <Cpu size={12} />}
                {response.cache_hit ? "cache_hit: true" : "cache_hit: false"}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d8d2c7] bg-[#f2eee7] px-2.5 py-1 font-semibold text-[#1a1614]">
                <Clock size={12} />
                {response.latency_ms.toFixed(1)} ms
                {speedup && speedup >= 2 && (
                  <span className="ml-1 rounded-full bg-[#2e7d5b] px-1.5 py-0.2 text-[10px] text-white">
                    {speedup}× faster
                  </span>
                )}
              </span>
            </div>
          </div>

          <p className="mt-4 max-w-[74ch] text-[15.5px] leading-[1.68] text-[#1a1614]">
            {response.answer}
          </p>
          <p className="mt-2 text-[11.5px] text-[#6d645b]">
            Illustrative demo content — not verified university information.
          </p>

          {/* Latency comparison hint when cache hit happens */}
          {response.cache_hit && previousLatencyMs && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-[#2e7d5b]/25 bg-[#eef7f2] px-3.5 py-2.5 text-[12px] text-[#1c4f3a]">
              <Zap size={14} className="shrink-0 text-[#2e7d5b]" />
              <span>
                Served instantly from version-aware cache for{" "}
                <strong className="font-mono-tech">{entry.campus_id}</strong>. Latency dropped from{" "}
                <strong className="font-mono-tech">{previousLatencyMs.toFixed(1)} ms</strong> to{" "}
                <strong className="font-mono-tech">{response.latency_ms.toFixed(1)} ms</strong>.
              </span>
            </div>
          )}

          {/* Citations */}
          {response.citations.length > 0 && (
            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h4 className="text-[11.5px] font-semibold uppercase tracking-[0.13em] text-[#6d645b]">
                  Demo resources ({response.citations.length})
                </h4>
                <span className="text-[11.5px] text-[#6d645b]">
                  Select a source to view document details
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {response.citations.map((cit, idx) => (
                  <CitationCard
                    key={`${cit.doc_id}-${idx}`}
                    citation={cit}
                    index={idx}
                    onSelect={onSelectCitation}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#eae5dc] pt-3 font-mono-tech text-[10.5px] text-[#786f65]">
            <span>trace_id: {response.trace_id}</span>
            <span>campus: {entry.campus_id} · active circulars only</span>
          </div>
        </div>
      )}

      {/* STATE 2: REFUSED_POLICY (Amber Warning) */}
      {response.status === "refused_policy" && (
        <div
          className="relative p-5 md:p-6"
          style={{
            background:
              "linear-gradient(135deg, #fff8e7 0%, #fcecc4 58%, #f7dfa3 100%)",
            color: "#3a2505",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#a16207]/35 bg-[#92400e] px-3 py-1 text-[12px] font-semibold text-[#fff9eb]">
              <ShieldAlert size={14} />
              <span>Intentional Policy Guardrail · refused_policy</span>
            </div>
            <div className="flex items-center gap-2 font-mono-tech text-[11px] text-[#78490c]">
              <span>{response.latency_ms.toFixed(1)} ms</span>
              <span>·</span>
              <span>0 citations</span>
            </div>
          </div>

          <h3 className="font-display mt-4 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-[#3a2505]">
            This decision needs to be confirmed by the relevant university department.
          </h3>

          <p className="mt-2 max-w-[68ch] text-[14.5px] leading-[1.6] text-[#573809]">
            I can help you find the right office to contact, though I cannot make personal
            decisions about eligibility, academics, financial aid, or disciplinary matters.
          </p>

          {/* Explicit 4 decision categories required by playbook */}
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {[
              "Eligibility decisions",
              "Academic decisions",
              "Financial-aid decisions",
              "Disciplinary decisions",
            ].map((item) => (
              <div
                key={item}
                className="flex items-center gap-2 rounded-xl border border-[#b45309]/25 bg-white/65 px-3 py-2 text-[12.5px] font-semibold text-[#5b3806]"
              >
                <ShieldCheck size={14} className="shrink-0 text-[#b45309]" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {/* Illustrative department contact fixture */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#b45309]/30 bg-[#fffdf7] p-4 shadow-sm">
            <div className="min-w-0">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.13em] text-[#92400e]">
                Sample Department Contact · {campus.shortName}
              </div>
              <div className="mt-1 text-[15px] font-semibold text-[#2e1c04]">
                {contact.label}
              </div>
              <div className="mt-0.5 text-[12.5px] text-[#6d4914]">
                Illustrative details — not verified campus contact information.
              </div>
              <div className="mt-1 font-mono-tech text-[11.5px] text-[#7c4d0f]">
                {contact.email}
              </div>
            </div>
            <a
              href={contact.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-[#92400e] px-4 py-2.5 text-[13px] font-semibold text-[#fff9eb] transition-colors hover:bg-[#78350f]"
            >
              View sample contact link
              <ArrowUpRight size={15} />
            </a>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#b45309]/20 pt-3 font-mono-tech text-[10.5px] text-[#78490c]">
            <span>trace_id: {response.trace_id}</span>
            <span>Safety guardrail enforced — not a technical error</span>
          </div>
        </div>
      )}

      {/* STATE 3: INSUFFICIENT_OR_STALE (Orange Notice) */}
      {response.status === "insufficient_or_stale" && (
        <div
          className="relative p-5 md:p-6"
          style={{
            background:
              "linear-gradient(135deg, #fff3ea 0%, #fbdcc6 58%, #f4c3a3 100%)",
            color: "#3f1c0b",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#b44318] px-3 py-1 text-[12px] font-semibold text-[#fff6f0]">
              <FileWarning size={14} />
              <span>Insufficient or Stale Info · insufficient_or_stale</span>
            </div>
            <span className="font-mono-tech text-[11px] font-medium text-[#8a3412]">
              {response.latency_ms.toFixed(1)} ms · Demo notice only
            </span>
          </div>

          <h3 className="font-display mt-4 text-[21px] font-semibold leading-tight tracking-[-0.025em] text-[#3f1c0b]">
            We couldn&apos;t find sufficiently up-to-date information to answer this confidently.
          </h3>

          <p className="mt-2 max-w-[68ch] text-[14.5px] leading-[1.6] text-[#5c2b12]">
            Please check with the relevant department or raise a support request so a staff member
            can confirm the latest information for you.
          </p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-2xl border border-[#c2410c]/25 bg-white/70 p-3.5">
              <CalendarClock size={18} className="mt-0.5 shrink-0 text-[#b44318]" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9a3412]">
                  Last Known Effective Date
                </div>
                <div className="mt-1 font-mono-tech text-[15px] font-semibold text-[#3f1c0b]">
                  {entry.last_known_effective_date ?? "Not provided in live response"}
                </div>
                <p className="mt-0.5 text-[12px] text-[#70361a]">
                  Expired or superseded demo notices are not shown as current information.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl border border-[#c2410c]/25 bg-white/70 p-3.5">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-[#b44318]" />
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9a3412]">
                  Why we stopped here
                </div>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#5c2b12]">
                  CampusAssist refuses to guess when current policy documents for{" "}
                  <strong className="font-mono-tech">{entry.campus_id}</strong> are missing,
                  expired, or inactive.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#b44318]/25 bg-[#fff8f3] p-4">
            <div>
              <div className="text-[14px] font-semibold text-[#3f1c0b]">
                Need current campus confirmation?
              </div>
              <div className="text-[12.5px] text-[#72381c]">
                Sample contact (not verified): {campus.helpdeskEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onEscalateTicket?.(entry)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#b44318] px-4 py-2.5 text-[13px] font-semibold text-[#fff6f0] transition-colors hover:bg-[#8c3210]"
            >
              <Ticket size={15} />
              Contact Student Services
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#c2410c]/20 pt-3 font-mono-tech text-[10.5px] text-[#8a3412]">
            <span>trace_id: {response.trace_id}</span>
            <span>Zero unsupported answers returned</span>
          </div>
        </div>
      )}

      {/* STATE 4: FALLBACK_LINKS (Slate / Blue Banner — exact required headline + top 3 links immediately) */}
      {response.status === "fallback_links" && (
        <div
          className="surface-grain relative p-5 text-[#eef4fc] md:p-6"
          style={{ background: "var(--mesh-slate-fallback)" }}
        >
          <div className="relative z-[2]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#8bb4e8]/40 bg-[#122033]/75 px-3 py-1 text-[12px] font-semibold text-[#d3e6fc]">
                <WifiOff size={14} className="text-[#91c2f7]" />
                <span>Graceful Fallback · fallback_links</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px] text-[#c5dcf7]">
                {entry.simulated_outage && (
                  <span className="rounded-full bg-[#c3dd1f]/20 px-2.5 py-0.5 text-[#e6f57f]">
                    SIMULATOR ACTIVE
                  </span>
                )}
                <span>{response.latency_ms.toFixed(1)} ms · not cached</span>
              </div>
            </div>

            {/* EXACT MANDATORY FALLBACK MESSAGE */}
            <h3 className="font-display mt-4 text-[22px] font-semibold leading-snug tracking-[-0.02em] text-white">
              {FALLBACK_EXACT_MESSAGE}
            </h3>

            <p className="mt-1.5 max-w-[68ch] text-[13.5px] leading-relaxed text-[#c6daf2]">
              The service is temporarily unavailable. The links shown are illustrative demo
              resources, not confirmed university portals.
            </p>

            {/* Top 3 direct links rendered immediately without extra clicks */}
            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <h4 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#b4d1f2]">
                  Sample Campus Links ({Math.min(response.citations.length, 3)} shown)
                </h4>
                <span className="text-[11px] text-[#b4d1f2]">
                  Available immediately — no extra clicks required
                </span>
              </div>

              {response.citations.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-3">
                  {response.citations.slice(0, 3).map((link, idx) => (
                    <CitationCard
                      key={`${link.doc_id}-${idx}`}
                      citation={link}
                      index={idx}
                      onSelect={onSelectCitation}
                      tone="fallback"
                    />
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#8bb4e8]/30 bg-[#122033]/65 p-4 text-[13px] text-[#d0e2f8]">
                  No sample campus links were returned for {entry.campus_id}. Example contact
                  (illustrative, not verified):{" "}
                  <span className="font-mono-tech">{campus.helpdeskEmail}</span>.
                </div>
              )}

              {response.citations.length > 0 && response.citations.length < 3 && (
                <p className="mt-2.5 text-[11.5px] text-[#b9d2ee]">
                  Note: {response.citations.length} sample link(s) are configured for{" "}
                  <span className="font-mono-tech">{entry.campus_id}</span>. Any additional campus
                  resources need verification before being presented as official.
                </p>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/14 pt-3 font-mono-tech text-[10.5px] text-[#b8d0ec]">
              <span>trace_id: {response.trace_id}</span>
              <span>Outage fallback is never written to cache</span>
            </div>
          </div>
        </div>
      )}
    </motion.article>
  );
}
