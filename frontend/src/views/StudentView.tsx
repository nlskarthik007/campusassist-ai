import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUp,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  FlaskConical,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  WifiOff,
  Zap,
} from "lucide-react";
import type {
  ApiMode,
  CampusId,
  Citation,
  ConversationEntry,
  QueryStatus,
} from "@/types/contracts";
import { getCampusMeta, FALLBACK_EXACT_MESSAGE } from "@/data/campuses";
import { DEMO_PROMPTS } from "@/mocks/mockData";
import { DotNumber } from "@/components/ui/DotNumber";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { ResponseStateCard } from "@/components/states/ResponseStateCard";

const EASE = [0.22, 1, 0.36, 1] as const;

export function StudentView({
  campusId,
  apiMode,
  entries,
  isLoading,
  error,
  simulateLlmDown,
  simulateDbDown,
  activeDocCount,
  onSubmitQuery,
  onClearHistory,
  onSelectCitation,
  onEscalateTicket,
  onPreviewState,
}: {
  campusId: CampusId;
  apiMode: ApiMode;
  entries: ConversationEntry[];
  isLoading: boolean;
  error: string | null;
  simulateLlmDown: boolean;
  simulateDbDown: boolean;
  activeDocCount: number;
  onSubmitQuery: (query: string) => void;
  onClearHistory: () => void;
  onSelectCitation: (citation: Citation) => void;
  onEscalateTicket: (entry: ConversationEntry) => void;
  onPreviewState: (status: QueryStatus) => void;
}) {
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const campus = getCampusMeta(campusId);
  const anyOutage = simulateLlmDown || simulateDbDown;

  // Build map of previous non-cached latency per normalized query so cache-hit shows exact drop
  const prevLatencyByQuery = useMemo(() => {
    const map = new Map<string, number>();
    // entries are newest-first, so walk oldest-first
    for (const e of [...entries].reverse()) {
      const key = `${e.campus_id}:${e.query.trim().toLowerCase()}`;
      if (!e.response.cache_hit && e.response.status === "answered") {
        map.set(key, e.response.latency_ms);
      }
    }
    return map;
  }, [entries]);

  const campusEntries = entries.filter((e) => e.campus_id === campusId);
  const stats = useMemo(() => {
    const answered = campusEntries.filter((e) => e.response.status === "answered").length;
    const cached = campusEntries.filter((e) => e.response.cache_hit).length;
    const refused = campusEntries.filter((e) => e.response.status === "refused_policy").length;
    return { answered, cached, refused, total: campusEntries.length };
  }, [campusEntries]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isLoading) return;
    onSubmitQuery(trimmed);
    setInput("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1160px] flex-col gap-5 px-4 pb-12 pt-4 sm:px-6 lg:px-8">
      {/* Persistent outage notice banner when Simulate Outage is enabled */}
      <AnimatePresence>
        {anyOutage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="surface-grain relative overflow-hidden rounded-[22px] border border-[#7ea9e0]/45 px-5 py-3.5 text-[#eef5ff] shadow-lg"
            style={{ background: "var(--mesh-slate-fallback)" }}
          >
            <div className="relative z-[2] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/15">
                  <WifiOff size={17} className="text-[#a6cffc]" />
                </span>
                <div>
                  <div className="text-[13.5px] font-semibold text-white">
                    {FALLBACK_EXACT_MESSAGE}
                  </div>
                  <div className="text-[11.5px] text-[#bfd6f2]">
                    Simulated outage active (
                    {[
                      simulateLlmDown && "LLM down",
                      simulateDbDown && "DB circuit breaker",
                    ]
                      .filter(Boolean)
                      .join(" + ")}
                    ). Ask any question below to see live graceful degradation.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onPreviewState("fallback_links")}
                className="rounded-full bg-white/18 px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-white/28"
              >
                Trigger Fallback Now
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ATMOSPHERIC WELCOME HERO (Signal Matrix Board organic mesh + editorial serif + dot-matrix strip) */}
      <section
        className="surface-grain relative overflow-hidden rounded-[30px] p-6 text-[#fbf7f0] shadow-[0_24px_60px_-32px_rgba(26,22,20,0.45)] md:rounded-[36px] md:p-8"
        style={{ background: "var(--mesh-campus-hero)" }}
      >
        {/* Decorative orbital SVG arcs */}
        <svg
          viewBox="0 0 600 260"
          className="pointer-events-none absolute -right-12 -top-8 z-[1] h-[290px] w-[520px] opacity-30"
          fill="none"
          aria-hidden
        >
          <ellipse cx="320" cy="130" rx="220" ry="62" transform="rotate(-18 320 130)" stroke="rgba(255,250,240,0.5)" strokeWidth="1.2" />
          <ellipse cx="320" cy="130" rx="185" ry="90" transform="rotate(-8 320 130)" stroke="rgba(255,250,240,0.35)" strokeWidth="1.1" />
          <ellipse cx="320" cy="130" rx="145" ry="112" transform="rotate(6 320 130)" stroke="rgba(255,250,240,0.22)" strokeWidth="1" />
          <circle cx="212" cy="166" r="6" fill="#c3dd1f" />
          <circle cx="436" cy="94" r="3.5" fill="#fbf7f0" fillOpacity="0.8" />
        </svg>

        <div className="relative z-[2] grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/14 px-3 py-1 font-mono-tech text-[11px] font-medium text-[#f5efe6] backdrop-blur-xs">
                <span
                  className="size-2 rounded-full"
                  style={{ background: campus.accent }}
                />
                {campus.fullName}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 font-mono-tech text-[10.5px] uppercase tracking-[0.08em] text-[#e8dfd2]">
                <ShieldCheck size={12} className="text-[#c3dd1f]" />
                {apiMode === "live" ? "Live" : "Demo mode"}
              </span>
            </div>

            <h1 className="font-display mt-4 text-[34px] font-medium leading-[0.98] tracking-[-0.045em] text-white sm:text-[42px] md:text-[48px]">
              Your campus,{" "}
              <span className="font-serif-accent font-normal italic tracking-[-0.01em] text-[#f3d4aa]">
                made easier.
              </span>
            </h1>

            <p className="mt-3 max-w-[54ch] text-[14.5px] leading-[1.6] text-[#ebe3d7]/88">
              Ask questions, find useful campus resources, and get guidance based on relevant
              university information for <strong className="font-medium text-white">{campus.fullName}</strong>.
              Personal eligibility and formal decisions are always handled by the relevant office.
            </p>
          </div>

          {/* Compact campus summary strip */}
          <div className="grid grid-cols-3 gap-2.5 lg:col-span-5">
            <div className="rounded-[22px] border border-white/12 bg-black/22 p-3.5 backdrop-blur-xs">
              <div className="text-[11px] font-medium text-[#dfd5c7]">Resources</div>
              <div className="mt-2.5">
                <DotNumber
                  value={String(activeDocCount)}
                  size="sm"
                  color="#ffffff"
                  delay={0.05}
                />
              </div>
              <div className="mt-2 font-mono-tech text-[10px] text-[#d5cabc]">
                {campus.shortName}
              </div>
            </div>

            <div className="rounded-[22px] border border-white/12 bg-black/22 p-3.5 backdrop-blur-xs">
              <div className="text-[11px] font-medium text-[#dfd5c7]">Answered</div>
              <div className="mt-2.5">
                <DotNumber
                  value={String(stats.answered)}
                  size="sm"
                  color="#c3dd1f"
                  delay={0.12}
                />
              </div>
              <div className="mt-2 font-mono-tech text-[10px] text-[#d5cabc]">
                {apiMode === "live" ? "this session" : "demo session"}
              </div>
            </div>

            <div className="rounded-[22px] border border-white/12 bg-black/22 p-3.5 backdrop-blur-xs">
              <div className="text-[11px] font-medium text-[#dfd5c7]">Routed</div>
              <div className="mt-2.5">
                <DotNumber
                  value={String(stats.refused)}
                  size="sm"
                  color="#f3c169"
                  delay={0.18}
                />
              </div>
              <div className="mt-2 font-mono-tech text-[10px] text-[#d5cabc]">
                to offices
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SIGNATURE QUESTION COMPOSER */}
      <SpotlightCard
        spotlightColor="rgba(184, 124, 75, 0.14)"
        className="rounded-[28px] border border-[#d6cfc4] bg-[#fbfaf7] shadow-[0_18px_45px_-28px_rgba(26,22,20,0.28)] transition-colors focus-within:border-[#b87c4b]/75"
      >
        <form onSubmit={handleSubmit} className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <span
              className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl text-white shadow-sm"
              style={{
                background: "linear-gradient(135deg, #2b221e 0%, #5a3c29 100%)",
              }}
            >
              <Sparkles size={16} className="text-[#f1c78e]" />
            </span>

            <div className="min-w-0 flex-1">
              <label htmlFor="student-query-input" className="sr-only">
                Ask CampusAssist AI a question for {campus.fullName}
              </label>
              <textarea
                id="student-query-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                rows={2}
                placeholder="Ask about deadlines, campus services, university processes and more..."
                className="w-full resize-none bg-transparent text-[15.5px] leading-relaxed text-[#1a1614] placeholder:text-[#8d847a] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#ece7de] pt-3">
            {/* Compact contextual indicators */}
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[#6a6157]">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#f0ece4] px-2.5 py-1 font-medium text-[#3b332d]">
                <BookOpenCheck size={12} className="text-[#2e7d5b]" />
                {campus.shortName}
              </span>
              <span className="hidden items-center gap-1 sm:inline-flex">
                <Clock size={12} /> Press Enter to send
              </span>
            </div>

            <div className="flex items-center gap-2">
              {campusEntries.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd6cc] bg-white px-3 py-2 text-[12px] font-medium text-[#645c53] transition-colors hover:border-[#b9b0a3] hover:text-[#1a1614]"
                >
                  <Trash2 size={13} />
                  Clear
                </button>
              )}

              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1a1614] px-4 py-2.5 text-[13px] font-semibold text-[#fbfaf7] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#332924] active:translate-y-0 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Finding resources…
                  </>
                ) : (
                  <>
                    Ask Assistant
                    <ArrowUp size={15} />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </SpotlightCard>

      {/* QUICK 2-MINUTE WALKTHROUGH PROMPTS + INDEPENDENT 4-STATE TEST BAR */}
      <div className="flex flex-col gap-2.5 rounded-[24px] border border-[#dad3c8] bg-[#f4f1ea] p-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6d645b]">
            <Zap size={12} className="text-[#b87c4b]" />
            Demo Prompts:
          </span>
          {DEMO_PROMPTS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSubmitQuery(p.query)}
              disabled={isLoading}
              title={`${p.stepTag}: ${p.query}`}
              className="group inline-flex items-center gap-1.5 rounded-full border border-[#d6cfc3] bg-[#fbfaf7] px-3 py-1 text-[12px] font-medium text-[#2c2520] transition-all hover:border-[#b87c4b] hover:bg-white disabled:opacity-50"
            >
              <span
                className="size-1.5 rounded-full"
                style={{
                  background:
                    p.stateHint === "answered"
                      ? "#2e7d5b"
                      : p.stateHint === "refused_policy"
                        ? "#b45309"
                        : "#b44318",
                }}
              />
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#e1dbd0] pt-2 sm:border-l sm:border-t-0 sm:pl-3 sm:pt-0">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#756b61]">
            <FlaskConical size={11} /> Test State:
          </span>
          {(
            [
              { id: "answered", label: "answered", dot: "#2e7d5b" },
              { id: "refused_policy", label: "refused", dot: "#b45309" },
              { id: "insufficient_or_stale", label: "stale", dot: "#b44318" },
              { id: "fallback_links", label: "fallback", dot: "#3b76b8" },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onPreviewState(s.id)}
              disabled={isLoading}
              className="inline-flex items-center gap-1 rounded-full bg-[#e8e3d9] px-2.5 py-1 font-mono-tech text-[10.5px] font-semibold text-[#332c26] transition-colors hover:bg-[#1a1614] hover:text-white disabled:opacity-50"
            >
              <span className="size-1.5 rounded-full" style={{ background: s.dot }} />
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Honest error alert if live API fails */}
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[#b91c1c]/35 bg-[#fef2f2] px-4 py-3 text-[13px] text-[#7f1d1d]"
        >
          <strong>Connection error:</strong> {error}
          <span className="ml-1 text-[#991b1b]">
            (Switch to Mock Mode in the sidebar if the FastAPI backend is not currently running.)
          </span>
        </div>
      )}

      {/* Loading indicator */}
      {isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="dot-matrix-bg flex items-center gap-4 rounded-[26px] border border-[#d8d2c7] bg-[#fbfaf7] p-5"
        >
          <div className="flex items-center gap-1.5">
            {[0, 0.14, 0.28].map((d) => (
              <motion.span
                key={d}
                className="block size-2.5 rounded-full bg-[#b87c4b]"
                animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.15, 0.8] }}
                transition={{ duration: 1.1, repeat: Infinity, delay: d }}
              />
            ))}
          </div>
          <div>
            <p className="text-[13.5px] font-semibold text-[#1a1614]">
              Searching active circulars for{" "}
              <span className="font-mono-tech">{campus.id}</span>…
            </p>
            <p className="text-[12px] text-[#6d645b]">
              Running policy guardrail check, freshness filter, and version-aware cache lookup.
            </p>
          </div>
        </motion.div>
      )}

      {/* Conversation Responses */}
      {campusEntries.length > 0 ? (
        <div className="space-y-4">
          {campusEntries.map((entry) => {
            const key = `${entry.campus_id}:${entry.query.trim().toLowerCase()}`;
            return (
              <ResponseStateCard
                key={entry.id}
                entry={entry}
                previousLatencyMs={prevLatencyByQuery.get(key) ?? null}
                onSelectCitation={onSelectCitation}
                onEscalateTicket={onEscalateTicket}
              />
            );
          })}
        </div>
      ) : (
        /* Bespoke empty state with Signal Matrix staggered sheets & dot-matrix motif */
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
          className="dot-matrix-bg flex flex-col items-center justify-center rounded-[30px] border border-[#d9d3c8] bg-[#f7f4ee] px-6 py-12 text-center"
        >
          {/* Three staggered paper sheets */}
          <div className="relative mb-6 h-[68px] w-[112px]" aria-hidden>
            {[
              { x: -12, y: 4, r: -7, bg: "#e7e1d6" },
              { x: 10, y: 2, r: 6, bg: "#efeae1" },
              { x: 0, y: -4, r: 0, bg: "#fbfaf7" },
            ].map((sheet, i) => (
              <span
                key={i}
                className="absolute left-1/2 top-1/2 block h-[58px] w-[82px] -translate-x-1/2 -translate-y-1/2 rounded-[12px] border border-[#d5cec2] shadow-sm"
                style={{
                  background: sheet.bg,
                  transform: `translate(calc(-50% + ${sheet.x}px), calc(-50% + ${sheet.y}px)) rotate(${sheet.r}deg)`,
                }}
              >
                {i === 2 && (
                  <span className="flex h-full flex-col justify-center gap-1.5 px-3">
                    <span className="h-1.5 w-10 rounded-full bg-[#2e7d5b]/55" />
                    <span className="h-1.5 w-14 rounded-full bg-[#cbc3b6]" />
                    <span className="h-1.5 w-9 rounded-full bg-[#cbc3b6]" />
                  </span>
                )}
              </span>
            ))}
          </div>

          <h2 className="font-display text-[23px] font-semibold tracking-[-0.03em] text-[#1a1614]">
            How can I help you today?
          </h2>
          <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-[#655c53]">
            Ask about deadlines, campus services, or university processes for{" "}
            <strong className="text-[#1a1614]">{campus.fullName}</strong>. Choose a suggested
            question below to get started.
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={() => onSubmitQuery("What is the semester fee payment deadline?")}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1a1614] px-4 py-2.5 text-[13px] font-semibold text-[#fbfaf7] transition-transform hover:-translate-y-0.5"
            >
              <CheckCircle2 size={15} className="text-[#c3dd1f]" />
              Semester fee deadline
            </button>
            <button
              type="button"
              onClick={() => onSubmitQuery("Am I eligible for the merit scholarship?")}
              className="inline-flex items-center gap-2 rounded-xl border border-[#b45309]/40 bg-[#fff5db] px-4 py-2.5 text-[13px] font-semibold text-[#78350f] transition-colors hover:bg-[#fdebb8]"
            >
              Merit scholarship eligibility
            </button>
          </div>
        </motion.section>
      )}
    </div>
  );
}
