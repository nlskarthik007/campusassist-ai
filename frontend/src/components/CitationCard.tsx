import { CalendarClock, ExternalLink, FileText } from "lucide-react";
import type { Citation } from "@/types/contracts";

export function CitationCard({
  citation,
  index,
  onSelect,
  tone = "default",
}: {
  citation: Citation;
  index: number;
  onSelect?: (citation: Citation) => void;
  tone?: "default" | "fallback";
}) {
  const isFallback = tone === "fallback";

  return (
    <button
      type="button"
      onClick={() => onSelect?.(citation)}
      className={`group flex w-full flex-col justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 ${
        isFallback
          ? "border-[#8bb4e8]/30 bg-[#182638]/75 text-[#eef4fc] hover:border-[#8bb4e8]/65 hover:bg-[#1e3047]"
          : "border-[#d8d2c7] bg-[#fbfaf7] text-[#1a1614] hover:border-[#2e7d5b]/55 hover:bg-white hover:shadow-[0_10px_28px_-14px_rgba(26,22,20,0.22)]"
      }`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-lg font-mono-tech text-[11px] font-semibold ${
              isFallback
                ? "bg-[#6fa6e3]/20 text-[#b4d4f8]"
                : "bg-[#2e7d5b]/12 text-[#236348]"
            }`}
          >
            {index + 1}
          </span>
          <span
            className={`truncate font-mono-tech text-[10.5px] font-medium uppercase tracking-[0.06em] ${
              isFallback ? "text-[#9ec0e6]" : "text-[#6c6359]"
            }`}
          >
            {citation.doc_id}
          </span>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono-tech text-[10px] font-semibold ${
            isFallback
              ? "bg-[#6fa6e3]/18 text-[#c9e0fa]"
              : "bg-[#2e7d5b]/10 text-[#236348]"
          }`}
        >
          <FileText size={10} />
          {citation.version === "static" ? "SAMPLE CAMPUS LINK" : "DEMO RESOURCE"}
        </span>
      </div>

      <div>
        <p
          className={`text-[13.5px] font-semibold leading-snug ${
            isFallback ? "text-white" : "text-[#1a1614]"
          }`}
        >
          {citation.title}
        </p>
        <p
          className={`mt-1 text-[12px] ${
            isFallback ? "text-[#a9c3e0]" : "text-[#635b53]"
          }`}
        >
          {citation.department}
        </p>
      </div>

      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[11px] ${
          isFallback
            ? "border-white/10 text-[#b4cbe6]"
            : "border-[#ebe6dc] text-[#6d645b]"
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-mono-tech">
          <CalendarClock size={12} />
          Eff: {citation.effective_date}
          {citation.expiry_date ? ` · Exp: ${citation.expiry_date}` : ""}
        </span>
        <span
          className={`inline-flex items-center gap-1 font-medium transition-transform duration-200 group-hover:translate-x-0.5 ${
            isFallback ? "text-[#9ecaff]" : "text-[#236348]"
          }`}
        >
          {isFallback ? "Open sample link" : "Inspect demo resource"}
          <ExternalLink size={12} />
        </span>
      </div>
    </button>
  );
}
