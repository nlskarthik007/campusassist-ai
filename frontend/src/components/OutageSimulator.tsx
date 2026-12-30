import { Database, Radio, Sparkles, WifiOff } from "lucide-react";

export function OutageSimulatorControl({
  simulateLlmDown,
  simulateDbDown,
  onToggleLlm,
  onToggleDb,
  variant = "sidebar",
}: {
  simulateLlmDown: boolean;
  simulateDbDown: boolean;
  onToggleLlm: (next: boolean) => void;
  onToggleDb: (next: boolean) => void;
  variant?: "sidebar" | "bento";
}) {
  const anyOutage = simulateLlmDown || simulateDbDown;

  if (variant === "sidebar") {
    return (
      <div
        className={`rounded-2xl border p-3 transition-all duration-300 ${
          anyOutage
            ? "border-[#7ea9e0]/55 bg-[#1b2b40]/90 text-[#eef5ff]"
            : "border-[#f4ece0]/12 bg-[#231d19]/90 text-[#ece4d8]"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {anyOutage ? (
              <WifiOff size={14} className="text-[#8fc1f8]" />
            ) : (
              <Radio size={14} className="text-[#c3dd1f]" />
            )}
            <span className="text-[11.5px] font-semibold uppercase tracking-[0.11em]">
              Simulate Outage
            </span>
          </div>
          <span
            className={`size-2 rounded-full ${
              anyOutage ? "bg-[#8fc1f8] animate-pulse" : "bg-[#c3dd1f]"
            }`}
          />
        </div>

        <p className="mt-1.5 text-[11px] leading-snug text-[#b3a79a]">
          {anyOutage
            ? "Fallback active — UI shows sample campus links without reloading."
            : "Frontend demo toggle (does not take down any real server)."}
        </p>

        <div className="mt-2.5 flex flex-col gap-1.5">
          <button
            type="button"
            role="switch"
            aria-checked={simulateLlmDown}
            onClick={() => onToggleLlm(!simulateLlmDown)}
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
              simulateLlmDown
                ? "bg-[#5a8cc9] text-white"
                : "bg-[#f4ece0]/7 text-[#d5cbc0] hover:bg-[#f4ece0]/12"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Sparkles size={12} /> LLM Outage
            </span>
            <span className="font-mono-tech text-[10px] font-semibold uppercase">
              {simulateLlmDown ? "ON" : "OFF"}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={simulateDbDown}
            onClick={() => onToggleDb(!simulateDbDown)}
            className={`flex items-center justify-between rounded-xl px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
              simulateDbDown
                ? "bg-[#5a8cc9] text-white"
                : "bg-[#f4ece0]/7 text-[#d5cbc0] hover:bg-[#f4ece0]/12"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Database size={12} /> DB Circuit Breaker
            </span>
            <span className="font-mono-tech text-[10px] font-semibold uppercase">
              {simulateDbDown ? "ON" : "OFF"}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // Bento / Admin command tile variant (inspired by Signal Matrix Rose Beacon + Web3 Bento Staking Tile)
  return (
    <section
      className="surface-grain relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[26px] p-5 text-white"
      style={{
        background: anyOutage
          ? "var(--mesh-slate-fallback)"
          : "var(--mesh-rose-pulse)",
      }}
    >
      <div className="relative z-[2] flex h-full flex-col">
        <header className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/75">
              Live Resilience Demo
            </div>
            <h3 className="font-display mt-1 text-[19px] font-semibold tracking-[-0.02em]">
              Outage Simulator
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-2.5 py-1 font-mono-tech text-[11px] font-semibold">
            <span
              className={`size-2 rounded-full ${
                anyOutage ? "bg-[#9ad0ff] animate-pulse" : "bg-[#c3dd1f]"
              }`}
            />
            {anyOutage ? "FALLBACK" : "HEALTHY"}
          </span>
        </header>

        {/* Concentric pulsing beacon inspired by Signal Matrix Board */}
        <div className="relative mx-auto my-5 h-[88px] w-[88px]" aria-hidden>
          {[0, 1.4, 2.8].map((delay) => (
            <span
              key={delay}
              className="absolute left-1/2 top-1/2 block h-[52px] w-[52px] rounded-full border border-white/45"
              style={{
                animation: `pulse-ring 4.2s ease-out ${delay}s infinite`,
              }}
            />
          ))}
          <span className="absolute left-1/2 top-1/2 grid h-[44px] w-[44px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/95 text-[#1a1614] shadow-lg">
            {anyOutage ? <WifiOff size={20} /> : <Radio size={20} />}
          </span>
        </div>

        <p className="text-[12.5px] leading-relaxed text-white/85">
          {anyOutage
            ? "Simulated outage is active. Student queries immediately render fallback_links with illustrative sample campus links."
            : "Toggle LLM or DB outage to prove graceful fallback_links degradation live without page reload."}
        </p>

        <div className="mt-4 space-y-2">
          <button
            type="button"
            role="switch"
            aria-checked={simulateLlmDown}
            onClick={() => onToggleLlm(!simulateLlmDown)}
            className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] ${
              simulateLlmDown
                ? "bg-white text-[#1b2b40]"
                : "bg-black/25 text-white hover:bg-black/35"
            }`}
          >
            <span className="flex items-center gap-2">
              <Sparkles size={14} /> Simulate LLM Down
            </span>
            <span className="font-mono-tech text-[11px]">
              {simulateLlmDown ? "ACTIVE" : "OFF"}
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={simulateDbDown}
            onClick={() => onToggleDb(!simulateDbDown)}
            className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-[13px] font-semibold transition-all active:scale-[0.98] ${
              simulateDbDown
                ? "bg-white text-[#1b2b40]"
                : "bg-black/25 text-white hover:bg-black/35"
            }`}
          >
            <span className="flex items-center gap-2">
              <Database size={14} /> Simulate DB Outage
            </span>
            <span className="font-mono-tech text-[11px]">
              {simulateDbDown ? "ACTIVE" : "OFF"}
            </span>
          </button>
        </div>

        <p className="mt-3 text-[10.5px] text-white/70">
          Simulation passes API flags (<span className="font-mono-tech">simulate_llm_down</span> /{" "}
          <span className="font-mono-tech">simulate_db_down</span>) — does not stop real backend
          services.
        </p>
      </div>
    </section>
  );
}
