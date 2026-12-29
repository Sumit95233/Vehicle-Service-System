import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Search, ArrowRight } from "lucide-react";

const QUICK_ROUTES = [
  { label: "Dashboard Overview", path: "/", group: "Navigate" },
  { label: "Work Orders & Kanban", path: "/work-orders", group: "Operations" },
  { label: "Vehicles Fleet", path: "/vehicles", group: "Operations" },
  { label: "Customers Directory", path: "/customers", group: "Operations" },
  { label: "Spare Parts Inventory", path: "/inventory", group: "Workshop" },
  { label: "Service Catalog & Bays", path: "/services", group: "Workshop" },
  { label: "Invoices & GST Billing", path: "/invoices", group: "Finance" },
  { label: "Maintenance & Fuel Logs", path: "/maintenance", group: "Fleet" },
  { label: "Analytics & Audit Logs", path: "/analytics", group: "Insights" },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return QUICK_ROUTES;
    return QUICK_ROUTES.filter((r) => r.label.toLowerCase().includes(q) || r.group.toLowerCase().includes(q));
  }, [query]);

  return (
    <AnimatePresence>
      {open && (
        <div className="no-print fixed inset-0 z-50 flex items-start justify-center pt-[12vh] p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Quick navigation"
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -8 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-lg rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 backdrop-blur-2xl shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border-color)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Jump to a page..."
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="rounded border border-[var(--border-color)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)]">ESC</kbd>
            </div>
            <div className="max-h-72 overflow-y-auto p-2 scrollbar-thin">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-muted)]">No matching views</p>
              ) : (
                filtered.map((item) => (
                  <button
                    key={item.path}
                    onClick={() => {
                      navigate(item.path);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm hover:bg-[var(--bg-subtle)] cursor-pointer transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="text-[var(--text-primary)] font-medium">{item.label}</span>
                      <span className="ml-2 text-xs text-[var(--text-muted)]">{item.group}</span>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
