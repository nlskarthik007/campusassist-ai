import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileText,
  X,
} from "lucide-react";
import type { Citation } from "@/types/contracts";

export function CitationDrawer({
  citation,
  onClose,
}: {
  citation: Citation | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {citation && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-[#120e0c]/55 backdrop-blur-xs"
            aria-hidden
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Source details for ${citation.title}`}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-[440px] flex-col border-l border-[#d8d2c7] bg-[#fbfaf7] text-[#1a1614] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#e6e0d6] bg-[#f4f0e8] px-5 py-4">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#236348]">
                  <FileText size={13} />
                  DEMO RESOURCE
                </div>
                <h2 className="font-display mt-1.5 text-[20px] font-semibold leading-tight tracking-[-0.02em]">
                  {citation.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close citation inspector"
                className="grid size-9 shrink-0 place-items-center rounded-full border border-[#d6cfc4] bg-white text-[#574f47] transition-colors hover:bg-[#ece7de] hover:text-[#1a1614]"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="rounded-2xl border border-[#e5dfd5] bg-white p-4">
                <dl className="space-y-3 text-[13px]">
                  <div className="flex items-center justify-between gap-3 border-b border-[#f0ebe2] pb-2.5">
                    <dt className="flex items-center gap-1.5 text-[#6d645b]">
                      <FileText size={14} /> Document ID
                    </dt>
                    <dd className="font-mono-tech font-semibold text-[#1a1614]">
                      {citation.doc_id}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#f0ebe2] pb-2.5">
                    <dt className="flex items-center gap-1.5 text-[#6d645b]">
                      <Building2 size={14} /> Department
                    </dt>
                    <dd className="font-medium text-[#1a1614]">{citation.department}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#f0ebe2] pb-2.5">
                    <dt className="flex items-center gap-1.5 text-[#6d645b]">
                      <CalendarClock size={14} /> Effective Date
                    </dt>
                    <dd className="font-mono-tech font-semibold text-[#1a1614]">
                      {citation.effective_date}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#f0ebe2] pb-2.5">
                    <dt className="text-[#6d645b]">Expiry Date</dt>
                    <dd className="font-mono-tech text-[#1a1614]">
                      {citation.expiry_date ?? "No expiry (persistent)"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#f0ebe2] pb-2.5">
                    <dt className="text-[#6d645b]">Version</dt>
                    <dd className="rounded-full bg-[#efeae0] px-2.5 py-0.5 font-mono-tech text-[11.5px] font-semibold">
                      {citation.version}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#6d645b]">Status</dt>
                    <dd className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f3ec] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#1f5d42]">
                      <CheckCircle2 size={12} />
                      {citation.is_active ? "Active" : "Inactive"}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-[#e5dfd5] bg-[#f4f0e8] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6d645b]">
                  Sample Resource URL
                </div>
                <p className="mt-1.5 break-all font-mono-tech text-[12px] text-[#2a231e]">
                  {citation.url}
                </p>
              </div>

              <p className="text-[12.5px] leading-relaxed text-[#6b6259]">
                This demo resource matches the locked{" "}
                <span className="font-mono-tech">Citation</span> schema. Its link and source content
                are illustrative and have not been verified as university information.
              </p>
            </div>

            <div className="border-t border-[#e6e0d6] bg-[#f4f0e8] p-4">
              <a
                href={citation.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1a1614] px-4 py-3 text-[13.5px] font-semibold text-[#fbfaf7] transition-colors hover:bg-[#322924]"
              >
                Open Sample Link
                <ExternalLink size={15} />
              </a>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
