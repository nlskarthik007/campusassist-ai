import React, { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  HeartPulse,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import type {
  ApiMode,
  AuditEvent,
  CampusDocument,
  CampusId,
  DocToggleResponse,
  HealthResponse,
} from "@/types/contracts";
import { CAMPUSES, getCampusMeta } from "@/data/campuses";
import { isDocExpired } from "@/mocks/mockData";
import { OutageSimulatorControl } from "@/components/OutageSimulator";
import { AdminDocsPanel } from "@/components/admin/AdminDocsPanel";
import { AuditViewer } from "@/components/admin/AuditViewer";

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

function BentoTile({
  title,
  action,
  className = "",
  children,
}: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`relative flex min-w-0 flex-col overflow-hidden rounded-[26px] border border-[#f4ece0]/12 bg-[#1c1715] p-5 text-[#f4ece0] ${className}`}
    >
      {(title || action) && (
        <header className="mb-3.5 flex items-center justify-between gap-2">
          {title && (
            <h3 className="font-mono-tech text-[11px] font-medium uppercase tracking-[0.12em] text-[#a79a8c]">
              {title}
            </h3>
          )}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

/* Fanned interactive campus portal card stack adapted from Web3 Bento `CardsTile` */
function PortalCardsTile({ campusId }: { campusId: CampusId }) {
  const cards = useMemo(
    () =>
      CAMPUSES.map((campus) => ({
        id: campus.id,
        label: `${campus.shortName} Portal`,
        code: campus.code,
        tag: campus.id,
        meta: `${campus.city} · Isolated scope`,
        color: campus.accent,
        color2: campus.accentSoft,
        ink: "#fff6ec",
      })),
    []
  );

  const [order, setOrder] = useState<string[]>(() => {
    const rest = cards.map((c) => c.id).filter((id) => id !== campusId);
    return [...rest, campusId];
  });
  const [glare, setGlare] = useState(32);

  useEffect(() => {
    setOrder((prev) => [...prev.filter((id) => id !== campusId), campusId]);
  }, [campusId]);

  const front = cards.find((c) => c.id === order[order.length - 1]) ?? cards[0];
  const PEEK = 42;
  const depth = order.length - 1;

  return (
    <BentoTile
      title={
        <span>
          Campus Scopes <sup className="text-[#c3dd1f]">{cards.length}</sup>
        </span>
      }
      className="lg:col-start-3 lg:row-start-1"
    >
      <div
        className="relative -mx-5 -mb-5 flex flex-1 flex-col justify-end overflow-hidden pt-1"
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setGlare(((e.clientX - r.left) / r.width) * 100);
        }}
      >
        <div className="relative">
          {order.map((id, pos) => {
            const c = cards.find((x) => x.id === id)!;
            const fromFront = order.length - 1 - pos;
            const isFront = fromFront === 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() =>
                  !isFront && setOrder((o) => [...o.filter((x) => x !== id), id])
                }
                aria-label={`${c.label} scope${isFront ? ", front" : ", bring forward"}`}
                className="absolute left-1/2 block w-[calc(100%-32px)] max-w-[290px] rounded-[14px] p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#cf8a55]"
                style={{
                  top: (depth - fromFront) * PEEK,
                  zIndex: pos + 1,
                  transform: `translateX(-50%) scale(${1 - fromFront * 0.055})`,
                  transformOrigin: "top center",
                  color: c.ink,
                  boxShadow: "0 -10px 26px -14px rgba(0,0,0,0.8)",
                  transition: `top 600ms cubic-bezier(0.34, 1.3, 0.64, 1), transform 600ms cubic-bezier(0.34, 1.3, 0.64, 1)`,
                  cursor: isFront ? "default" : "pointer",
                }}
              >
                <span className="relative block w-full" style={{ paddingTop: "60%" }}>
                  <span
                    className="absolute inset-0 overflow-hidden rounded-[14px]"
                    style={{
                      background: `linear-gradient(135deg, ${c.color} 0%, ${c.color2} 100%)`,
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4)",
                    }}
                  >
                    <span
                      aria-hidden
                      className="absolute inset-0"
                      style={{
                        backgroundImage:
                          "linear-gradient(115deg, transparent 20%, rgba(255,255,255,0.32) 45%, transparent 72%)",
                        backgroundSize: "240% 100%",
                        backgroundPosition: `${glare + fromFront * 18}% 0`,
                        mixBlendMode: "soft-light",
                        transition: `background-position 650ms ${EASE}`,
                      }}
                    />
                    <span className="relative flex items-center justify-between px-4 pt-3.5">
                      <span className="truncate text-[13px] font-bold">{c.label}</span>
                      <span className="font-mono-tech text-[11px] font-semibold opacity-90">
                        {c.code}
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
          <div
            aria-hidden
            className="invisible mx-auto w-[calc(100%-32px)] max-w-[290px]"
            style={{ marginTop: depth * PEEK }}
          >
            <div style={{ paddingTop: "28%" }} />
          </div>
        </div>

        <div
          className="relative z-10 flex h-[78px] shrink-0 items-end justify-between gap-2 border-t border-white/10 px-5 pb-3.5"
          style={{
            background: "rgba(24, 19, 17, 0.78)",
            backdropFilter: "blur(16px)",
          }}
        >
          <div className="min-w-0">
            <p className="truncate font-mono-tech text-[13px] font-semibold text-white">
              {front.tag}
            </p>
            <p className="truncate text-[11px] text-[#b4a799]">{front.meta}</p>
          </div>
          <ShieldCheck size={16} className="shrink-0 text-[#c3dd1f]" />
        </div>
      </div>
    </BentoTile>
  );
}

/* Semicircle latency gauge adapted from Web3 Bento `GasTile` */
function LatencyGaugeTile({ avgLatencyMs, cachedPct }: { avgLatencyMs: number; cachedPct: number }) {
  const [tier, setTier] = useState<"Cached" | "Live" | "Peak">("Live");
  const val = tier === "Cached" ? 2.4 : tier === "Peak" ? 280 : avgLatencyMs;
  const t = Math.min(1, val / 320);
  const R = 60;
  const len = Math.PI * R;
  const angle = -90 + t * 180;
  const accent = tier === "Cached" ? "#c3dd1f" : tier === "Peak" ? "#e0874f" : "#cf8a55";

  return (
    <BentoTile
      title="Latency Gauge"
      action={
        <span className="font-mono-tech text-[10.5px] text-[#c3dd1f]">
          {cachedPct}% cached
        </span>
      }
      className="lg:col-start-4 lg:row-start-1"
    >
      <div className="flex flex-1 flex-col items-center justify-center">
        <svg width="148" height="84" viewBox="0 0 148 84" aria-hidden>
          <path
            d="M 14 76 A 60 60 0 0 1 134 76"
            fill="none"
            stroke="rgba(244,236,224,0.1)"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M 14 76 A 60 60 0 0 1 134 76"
            fill="none"
            stroke={accent}
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={len}
            style={{
              strokeDashoffset: len * (1 - t),
              transition: `stroke-dashoffset 700ms ${EASE}`,
            }}
          />
          <g
            style={{
              transform: `rotate(${angle}deg)`,
              transformOrigin: "74px 76px",
              transition: `transform 700ms ${EASE}`,
            }}
          >
            <line
              x1="74"
              y1="76"
              x2="74"
              y2="30"
              stroke="#fbfaf7"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
          <circle cx="74" cy="76" r="5" fill="#fbfaf7" />
        </svg>

        <p className="font-mono-tech mt-2 text-[26px] font-semibold leading-none tabular-nums text-white">
          {val.toFixed(1)}{" "}
          <span className="text-[13px] font-normal text-[#a79a8c]">ms</span>
        </p>
        <p className="mt-1 font-mono-tech text-[10.5px] text-[#9e9183]">
          Illustrative {tier.toLowerCase()} response profile
        </p>
      </div>

      <div className="mt-3 flex justify-center">
        <div className="inline-flex rounded-full border border-[#f4ece0]/14 p-0.5">
          {(["Cached", "Live", "Peak"] as const).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => setTier(o)}
              className={`rounded-full px-2.5 py-1 font-mono-tech text-[10.5px] font-medium transition-colors ${
                tier === o
                  ? "bg-[#f4ece0] text-[#1a1614]"
                  : "text-[#a99c8e] hover:text-white"
              }`}
            >
              {o}
            </button>
          ))}
        </div>
      </div>
    </BentoTile>
  );
}

/* Smooth dual curve chart adapted from Web3 Bento `ChartTile` */
function smoothPath(pts: ReadonlyArray<readonly [number, number]>) {
  return pts
    .map(([x, y], i) => {
      if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const [px, py] = pts[i - 1];
      const m = (px + x) / 2;
      return `C ${m.toFixed(1)} ${py.toFixed(1)}, ${m.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");
}

function CacheChartTile({ auditEvents }: { auditEvents: AuditEvent[] }) {
  const [range, setRange] = useState<"1W" | "1M" | "Demo">("Demo");
  const W = 600;
  const H = 175;

  const series = useMemo(() => {
    const baseHits = [12, 18, 22, 27, 24, 34, 39, 44, 41, 52];
    const baseMiss = [28, 30, 26, 25, 22, 21, 19, 18, 17, 16];
    const mult = range === "1M" ? 2.4 : range === "1W" ? 1.3 : 1;
    const bonus = Math.min(20, auditEvents.length);
    const hit = baseHits.map((v, i) => Math.round(v * mult + (i === baseHits.length - 1 ? bonus : 0)));
    const miss = baseMiss.map((v) => Math.round(v * mult));
    return { hit, miss };
  }, [range, auditEvents.length]);

  const hi = Math.max(...series.hit, ...series.miss, 10);
  const y = (v: number) => H - 14 - (v / hi) * (H - 36);
  const ph = series.hit.map((v, i) => [(i / (series.hit.length - 1)) * W, y(v)] as const);
  const pm = series.miss.map((v, i) => [(i / (series.miss.length - 1)) * W, y(v)] as const);
  const lh = smoothPath(ph);
  const lm = smoothPath(pm);

  return (
    <BentoTile
      title="Cached vs Uncached Queries (Illustrative Trend)"
      className="sm:col-span-2 lg:col-span-2 lg:row-start-2"
      action={
        <div className="inline-flex rounded-full border border-[#f4ece0]/14 p-0.5">
          {(["Demo", "1W", "1M"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-full px-2.5 py-0.5 font-mono-tech text-[10.5px] font-medium transition-colors ${
                range === r ? "bg-[#f4ece0] text-[#1a1614]" : "text-[#a99c8e] hover:text-white"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      }
    >
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <div className="flex items-center gap-2 text-[11.5px] text-[#b4a799]">
            <span className="h-[3px] w-4 rounded-full bg-[#c3dd1f]" />
            Version-aware cache hits
          </div>
          <p className="font-mono-tech mt-0.5 text-[22px] font-semibold tabular-nums text-white">
            {series.hit[series.hit.length - 1]}
          </p>
        </div>
        <div>
          <div className="flex items-center gap-2 text-[11.5px] text-[#b4a799]">
            <span className="h-0 w-4 border-t-2 border-dashed border-[#cf8a55]" />
            Uncached retrieval
          </div>
          <p className="font-mono-tech mt-0.5 text-[22px] font-semibold tabular-nums text-[#cf8a55]">
            {series.miss[series.miss.length - 1]}
          </p>
        </div>
        <span className="ml-auto rounded-full bg-[#c3dd1f]/15 px-2.5 py-1 font-mono-tech text-[10.5px] font-semibold text-[#c3dd1f]">
          Illustrative visualization
        </span>
      </div>

      <div className="relative mt-3 h-[165px] w-full">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full" aria-hidden>
          <defs>
            <linearGradient id="ca-cache-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#c3dd1f" stopOpacity="0.28" />
              <stop offset="1" stopColor="#c3dd1f" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line
              key={f}
              x1={0}
              x2={W}
              y1={H * f}
              y2={H * f}
              stroke="rgba(244,236,224,0.08)"
              strokeDasharray="2 6"
            />
          ))}
          <path d={`${lh} L ${W} ${H} L 0 ${H} Z`} fill="url(#ca-cache-fill)" />
          <path d={lm} fill="none" stroke="#cf8a55" strokeWidth="1.8" strokeDasharray="5 5" />
          <path d={lh} fill="none" stroke="#c3dd1f" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      </div>
    </BentoTile>
  );
}

export function AdminView({
  campusId,
  apiMode,
  health,
  healthLatencyMs,
  healthError,
  docs,
  docsLoading,
  docsError,
  auditEvents,
  auditLoading,
  auditError,
  scopeAllAudit,
  simulateLlmDown,
  simulateDbDown,
  lastToggleFeedback,
  campusCacheVersion,
  onToggleLlm,
  onToggleDb,
  onToggleDoc,
  onRefreshDocs,
  onRefreshAudit,
  onRefreshHealth,
  onToggleAuditScope,
}: {
  campusId: CampusId;
  apiMode: ApiMode;
  health: HealthResponse | null;
  healthLatencyMs: number;
  healthError: string | null;
  docs: CampusDocument[];
  docsLoading: boolean;
  docsError: string | null;
  auditEvents: AuditEvent[];
  auditLoading: boolean;
  auditError: string | null;
  scopeAllAudit: boolean;
  simulateLlmDown: boolean;
  simulateDbDown: boolean;
  lastToggleFeedback: DocToggleResponse | null;
  campusCacheVersion: number | null;
  onToggleLlm: (next: boolean) => void;
  onToggleDb: (next: boolean) => void;
  onToggleDoc: (doc: CampusDocument) => Promise<void>;
  onRefreshDocs: () => void;
  onRefreshAudit: () => void;
  onRefreshHealth: () => void;
  onToggleAuditScope: (all: boolean) => void;
}) {
  const campus = getCampusMeta(campusId);
  const anyOutage = simulateLlmDown || simulateDbDown;
  const healthStatusLabel = anyOutage
    ? "Simulated outage active"
    : health?.status === "ok"
      ? apiMode === "mock"
        ? "Mock health: ok"
        : "API healthy"
      : health
        ? `API ${health.status}`
        : healthError
          ? "API unavailable"
          : "Checking API";
  const healthStatusColor = anyOutage
    ? "#8fc1f8"
    : health?.status === "ok"
      ? "#c3dd1f"
      : "#ffb48f";

  // Response state distribution from real audit events (zero invented counts!)
  const distribution = useMemo(() => {
    const counts = {
      answered: 0,
      refused_policy: 0,
      insufficient_or_stale: 0,
      fallback_links: 0,
    };
    let cacheHits = 0;
    let latencySum = 0;
    let latencyCount = 0;
    const latencySamples: number[] = [];

    for (const ev of auditEvents) {
      if (ev.status in counts) {
        counts[ev.status as keyof typeof counts] += 1;
      }
      if (ev.event_type === "query_cache_hit") cacheHits += 1;
      if (
        typeof ev.details.latency_ms === "number" &&
        Number.isFinite(ev.details.latency_ms) &&
        ev.details.latency_ms >= 0
      ) {
        latencySum += ev.details.latency_ms;
        latencyCount += 1;
        latencySamples.push(ev.details.latency_ms);
      }
    }

    const total = Math.max(
      1,
      counts.answered +
        counts.refused_policy +
        counts.insufficient_or_stale +
        counts.fallback_links
    );
    return {
      items: [
        { key: "answered", label: "answered", value: counts.answered, color: "#5cb88a" },
        { key: "refused_policy", label: "refused", value: counts.refused_policy, color: "#eab354" },
        {
          key: "insufficient_or_stale",
          label: "stale",
          value: counts.insufficient_or_stale,
          color: "#df794c",
        },
        { key: "fallback_links", label: "fallback", value: counts.fallback_links, color: "#72a6e3" },
      ],
      total,
      rawTotal:
        counts.answered +
        counts.refused_policy +
        counts.insufficient_or_stale +
        counts.fallback_links,
      cacheHits,
      avgLatency: latencyCount > 0 ? latencySum / latencyCount : 0,
      latencySamples: latencySamples.slice(0, 12),
      cachedPct:
        counts.answered + counts.refused_policy > 0
          ? Math.round((cacheHits / (counts.answered + counts.refused_policy)) * 100)
          : 0,
    };
  }, [auditEvents]);

  const activeDocsCount = docs.filter((d) => d.is_active && !isDocExpired(d)).length;
  const expiredDocsCount = docs.filter((d) => isDocExpired(d)).length;

  return (
    <div
      className="min-h-full w-full px-4 pb-14 pt-4 text-[#f4ece0] sm:px-6 lg:px-8"
      style={{
        background:
          "radial-gradient(900px 520px at 8% -10%, rgba(184,124,75,0.14), transparent 65%), radial-gradient(800px 520px at 96% 12%, rgba(132,96,158,0.12), transparent 65%), #120f0e",
      }}
    >
      <div className="mx-auto max-w-[1200px] space-y-4">
        {/* Compact Admin Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div>
            <div className="flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.14em] text-[#cf8a55]">
              <HeartPulse size={13} />
              <span>Admin Operations Console</span>
            </div>
            <h1 className="font-display mt-1 text-[28px] font-semibold tracking-[-0.035em] text-white sm:text-[32px]">
              {campus.fullName}{" "}
              <span className="font-serif-accent font-normal italic text-[#e5be96]">
                system overview
              </span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefreshHealth}
              className="inline-flex items-center gap-2 rounded-full border border-[#f4ece0]/15 bg-[#1e1917] px-3.5 py-1.5 font-mono-tech text-[11.5px] font-medium text-[#ede3d5] transition-colors hover:bg-[#2a2320]"
            >
              {health?.status === "ok" ? (
                <CheckCircle2 size={13} className="text-[#c3dd1f]" />
              ) : healthError ? (
                <WifiOff size={13} className="text-[#8fc1f8]" />
              ) : (
                <Activity size={13} className="text-amber-400" />
              )}
              <span>
                /health: {health?.status ?? (healthError ? "offline" : "checking")} (
                {healthLatencyMs.toFixed(0)}ms)
              </span>
              <RefreshCw size={11} className="text-[#9e9183]" />
            </button>
            {healthError && (
              <span
                role="alert"
                className="rounded-full border border-red-400/30 bg-red-950/45 px-3 py-1.5 text-[11px] text-red-200"
              >
                {healthError}
              </span>
            )}

            <span className="rounded-full bg-[#f4ece0] px-3 py-1.5 font-mono-tech text-[11.5px] font-semibold text-[#1a1614]">
              {apiMode === "live" ? "LIVE API" : "MOCK MODE"}
            </span>
          </div>
        </header>

        {/* TOP BENTO ROW (4 columns on lg) */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Hero Tile (2 cols) */}
          <BentoTile
            title="System Health & Activity"
            action={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#c3dd1f]/15 px-2.5 py-0.5 font-mono-tech text-[10.5px] font-semibold text-[#c3dd1f]">
                <span className="size-1.5 rounded-full bg-[#c3dd1f]" />
                cache {campusCacheVersion === null ? "version unknown" : `v${campusCacheVersion}`}
              </span>
            }
            className="sm:col-span-2 lg:col-span-2 lg:row-start-1"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p
                  className="font-display text-[28px] font-semibold leading-tight tracking-[-0.03em] text-white sm:text-[32px]"
                  style={{ color: healthStatusColor }}
                >
                  {healthStatusLabel}
                </p>
                <p className="mt-1 text-[13px] text-[#afa295]">
                  {activeDocsCount} active circulars · {expiredDocsCount} expired blocked ·{" "}
                  {auditEvents.length} audit events loaded
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#9b8e80]">
                  Audit Events
                </p>
                <p className="font-mono-tech text-[38px] font-semibold leading-none tabular-nums text-white">
                  {auditEvents.length}
                </p>
                <p className="mt-1 font-mono-tech text-[11px] text-[#c3dd1f]">
                  {distribution.cacheHits} cache hits
                </p>
              </div>
            </div>
            <div className="mt-5">
              <div className="mb-2 flex items-center justify-between font-mono-tech text-[10px] text-[#9a8d7f]">
                <span>Recorded query latency</span>
                <span>{distribution.latencySamples.length} samples</span>
              </div>
              {distribution.latencySamples.length > 0 ? (
                <div
                  role="img"
                  aria-label={`Recorded query latency across ${distribution.latencySamples.length} audit events`}
                  className="flex h-[48px] items-end gap-[4px]"
                >
                  {distribution.latencySamples.map((latency, index) => (
                    <span
                      key={`${index}-${latency}`}
                      title={`${latency.toFixed(1)} ms`}
                      aria-hidden="true"
                      className="flex-1 rounded-t-[3px] bg-[#cf8a55]/80 transition-[height]"
                      style={{
                        height: `${Math.max(
                          8,
                          (latency / Math.max(...distribution.latencySamples, 1)) * 100
                        )}%`,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <p className="font-mono-tech text-[10px] text-[#9a8d7f]">
                  No query latency data yet.
                </p>
              )}
            </div>
          </BentoTile>

          {/* Fanned Campus Scopes Cards */}
          <PortalCardsTile campusId={campusId} />

          {/* Semicircle Latency Gauge */}
          <LatencyGaugeTile
            avgLatencyMs={distribution.avgLatency}
            cachedPct={distribution.cachedPct}
          />

          {/* Dual-curve chart */}
          <CacheChartTile auditEvents={auditEvents} />

          {/* Response State Allocation Tile */}
          <BentoTile title="Response State Allocation" className="lg:col-start-3 lg:row-start-2">
            <p className="font-mono-tech text-[24px] font-semibold tabular-nums text-white">
              {distribution.rawTotal}{" "}
              <span className="text-[12px] font-normal text-[#9f9386]">audit queries</span>
            </p>

            <div className="mt-4 flex h-8 gap-1">
              {distribution.items.map((item) => {
                const pct =
                  distribution.rawTotal > 0 ? (item.value / distribution.total) * 100 : 25;
                return (
                  <span
                    key={item.key}
                    title={`${item.label}: ${item.value}`}
                    className="rounded-[7px] transition-all duration-500"
                    style={{
                      flexBasis: `${Math.max(4, pct)}%`,
                      background: item.color,
                      opacity: item.value > 0 ? 1 : 0.18,
                    }}
                  />
                );
              })}
            </div>

            <ul className="mt-4 space-y-2">
              {distribution.items.map((item) => (
                <li
                  key={item.key}
                  className="flex items-center justify-between text-[12px]"
                >
                  <span className="flex items-center gap-2 text-[#ddd2c5]">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ background: item.color }}
                    />
                    {item.label}
                  </span>
                  <span className="font-mono-tech tabular-nums text-[#b5a79a]">
                    {item.value} (
                    {distribution.rawTotal > 0
                      ? Math.round((item.value / distribution.rawTotal) * 100)
                      : 0}
                    %)
                  </span>
                </li>
              ))}
            </ul>
          </BentoTile>

          {/* Outage Simulator Beacon Command Tile */}
          <OutageSimulatorControl
            simulateLlmDown={simulateLlmDown}
            simulateDbDown={simulateDbDown}
            onToggleLlm={onToggleLlm}
            onToggleDb={onToggleDb}
            variant="bento"
          />
        </div>

        {/* Document Freshness Controls */}
        <AdminDocsPanel
          campusId={campusId}
          docs={docs}
          isLoading={docsLoading}
          error={docsError}
          onToggleDoc={onToggleDoc}
          onRefresh={onRefreshDocs}
          lastToggleFeedback={lastToggleFeedback}
        />

        {/* Audit Viewer */}
        <AuditViewer
          campusId={campusId}
          events={auditEvents}
          isLoading={auditLoading}
          error={auditError}
          scopeAllCampuses={scopeAllAudit}
          onToggleScope={onToggleAuditScope}
          onRefresh={onRefreshAudit}
        />
      </div>
    </div>
  );
}
