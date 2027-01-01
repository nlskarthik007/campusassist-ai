import { useState, useRef, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Check, ChevronDown, Plus, ShieldCheck } from "lucide-react";
import { CAMPUSES, getCampusMeta, type CampusMeta } from "@/data/campuses";
import type { CampusId } from "@/types/contracts";

export function CampusSelector({
  value,
  onChange,
  campuses = CAMPUSES,
  onAddCampus,
  variant = "sidebar",
  compact = false,
}: {
  value: CampusId;
  onChange: (campusId: CampusId) => void;
  campuses?: CampusMeta[];
  onAddCampus?: () => void;
  variant?: "sidebar" | "light" | "dark";
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = getCampusMeta(value, campuses);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const isLight = variant === "light";

  return (
    <div ref={rootRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Selected campus: ${current.fullName}. Click to switch campus.`}
        className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border transition-all duration-200 ${
          compact ? "px-3 py-2" : "px-3.5 py-2.5"
        } ${
          isLight
            ? "border-[#d8d3c9] bg-[#fbfaf7] text-[#1a1614] hover:border-[#b87c4b]/60 hover:bg-white shadow-sm"
            : "border-[#f4ece0]/14 bg-[#261f1b]/85 text-[#f5efe6] hover:border-[#cf8a55]/50 hover:bg-[#2f2621]"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-8 shrink-0 place-items-center rounded-xl font-mono-tech text-[11px] font-semibold"
            style={{
              background: current.accentSoft,
              color: current.accent,
              boxShadow: `inset 0 0 0 1px ${current.accent}44`,
            }}
          >
            {current.code}
          </span>
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13px] font-semibold leading-tight">
                {current.shortName}
              </span>
            </div>
            {!compact && (
              <div
                className={`truncate font-mono-tech text-[10.5px] ${
                  isLight ? "text-[#6d655d]" : "text-[#b6aa9d]"
                }`}
              >
                {current.id}
              </div>
            )}
          </div>
        </div>
        <ChevronDown
          size={15}
          className={`shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""} ${
            isLight ? "text-[#6d655d]" : "text-[#b6aa9d]"
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            aria-label="Select campus"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className={`absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-2xl border p-1.5 shadow-2xl ${
              isLight
                ? "border-[#d8d3c9] bg-[#fbfaf7] text-[#1a1614]"
                : "border-[#f4ece0]/16 bg-[#211b18] text-[#f5efe6]"
            }`}
          >
            <div
              className={`flex items-center gap-1.5 px-2.5 pb-1.5 pt-1 text-[10.5px] font-medium uppercase tracking-[0.12em] ${
                isLight ? "text-[#7a7168]" : "text-[#9f9386]"
              }`}
            >
              <ShieldCheck size={12} className="text-[#c3dd1f]" />
              <span>Isolated Campus Scope</span>
            </div>
            {campuses.map((campus) => {
              const selected = campus.id === value;
              return (
                <button
                  key={campus.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(campus.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                    selected
                      ? isLight
                        ? "bg-[#ebe6dc] text-[#1a1614]"
                        : "bg-[#f4ece0]/12 text-[#fffaf2]"
                      : isLight
                        ? "hover:bg-[#f2eee6]"
                        : "hover:bg-[#f4ece0]/6"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="grid size-7 shrink-0 place-items-center rounded-lg"
                      style={{ background: campus.accentSoft, color: campus.accent }}
                    >
                      <Building2 size={14} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium">{campus.fullName}</div>
                      <div
                        className={`truncate font-mono-tech text-[10.5px] ${
                          isLight ? "text-[#746b62]" : "text-[#a4988c]"
                        }`}
                      >
                        {campus.id} · {campus.city}
                      </div>
                    </div>
                  </div>
                  {selected && (
                    <Check size={15} style={{ color: campus.accent }} className="shrink-0" />
                  )}
                </button>
              );
            })}

            {onAddCampus && (
              <div
                className={`mt-1 border-t pt-1 ${
                  isLight ? "border-[#e6e0d6]" : "border-[#f4ece0]/10"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onAddCampus();
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[12.5px] font-semibold transition-colors ${
                    isLight
                      ? "text-[#2e5e46] hover:bg-[#e6f3ec]"
                      : "text-[#c3dd1f] hover:bg-[#c3dd1f]/12"
                  }`}
                >
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-lg ${
                      isLight ? "bg-[#2e7d5b]/12" : "bg-[#c3dd1f]/15"
                    }`}
                  >
                    <Plus size={14} />
                  </span>
                  <span>Add campus</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
