import { useEffect, useMemo, useState, type ComponentType, type KeyboardEvent } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Car,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Moon,
  Package,
  Receipt,
  Search,
  Sun,
  Users,
  Wrench,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { cn } from "../../lib/format";

interface PaletteItem {
  id: string;
  label: string;
  group: string;
  icon: ComponentType<{ className?: string }>;
  staffOnly?: boolean;
  action: () => void;
}

const ROUTES: { path: string; label: string; group: string; icon: ComponentType<{ className?: string }>; staffOnly?: boolean }[] = [
  { label: "Dashboard Overview", path: "/", group: "Navigate", icon: LayoutDashboard },
  { label: "Work Orders & Kanban", path: "/work-orders", group: "Operations", icon: ClipboardList },
  { label: "Vehicles Fleet", path: "/vehicles", group: "Operations", icon: Car },
  { label: "Customers Directory", path: "/customers", group: "Operations", icon: Users, staffOnly: true },
  { label: "Service Catalog & Bays", path: "/services", group: "Workshop", icon: Wrench, staffOnly: true },
  { label: "Spare Parts Inventory", path: "/inventory", group: "Workshop", icon: Package, staffOnly: true },
  { label: "Invoices & GST Billing", path: "/invoices", group: "Finance", icon: Receipt },
  { label: "Maintenance & Fuel Logs", path: "/maintenance", group: "Fleet", icon: CalendarClock },
  { label: "Analytics & Audit Logs", path: "/analytics", group: "Insights", icon: BarChart3, staffOnly: true },
];

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const navigate = useNavigate();
  const { isStaff, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const items = useMemo<PaletteItem[]>(() => {
    const navItems: PaletteItem[] = ROUTES.filter((r) => isStaff || !r.staffOnly).map((r) => ({
      id: r.path,
      label: r.label,
      group: r.group,
      icon: r.icon,
      action: () => navigate(r.path),
    }));

    const quickActions: PaletteItem[] = [
      {
        id: "action-theme",
        label: theme === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme",
        group: "Action",
        icon: theme === "dark" ? Sun : Moon,
        action: () => toggleTheme(),
      },
      {
        id: "action-logout",
        label: "Sign Out of AutoPulse",
        group: "Action",
        icon: LogOut,
        action: () => {
          logout();
          navigate("/login");
        },
      },
    ];

    return [...navItems, ...quickActions];
  }, [isStaff, logout, navigate, theme, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q));
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  function runItem(item?: PaletteItem) {
    if (!item) return;
    item.action();
    onClose();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (filtered.length === 0 ? 0 : (prev + 1) % filtered.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (filtered.length === 0 ? 0 : (prev - 1 + filtered.length) % filtered.length));
    } else if (e.key === "Enter") {
      e.preventDefault();
      runItem(filtered[activeIdx]);
    }
  }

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
            aria-label="Quick navigation and actions"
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
                onKeyDown={handleKeyDown}
                placeholder="Jump to a page or run an action..."
                aria-label="Search pages and actions"
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              />
              <kbd className="rounded border border-[var(--border-color)] px-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)]">ESC</kbd>
            </div>
            <div className="max-h-80 overflow-y-auto p-2 scrollbar-thin" role="listbox">
              {filtered.length === 0 ? (
                <p className="py-6 text-center text-sm text-[var(--text-muted)]">No matching views or actions</p>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === activeIdx;
                  return (
                    <button
                      key={item.id}
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIdx(idx)}
                      onClick={() => runItem(item)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm cursor-pointer transition-colors",
                        active ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-4 w-4 shrink-0 opacity-85" />
                        <span className="font-medium truncate">{item.label}</span>
                        <span className={cn("text-[11px] shrink-0", active ? "opacity-80" : "text-[var(--text-muted)]")}>
                          {item.group}
                        </span>
                      </div>
                      <ArrowRight className={cn("h-3.5 w-3.5 shrink-0 transition-transform", active ? "translate-x-0.5" : "text-[var(--text-muted)]")} />
                    </button>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between border-t border-[var(--border-color)] px-4 py-2 text-[10px] text-[var(--text-muted)]">
              <span>Use ↑↓ to move · Enter to select</span>
              <span>{filtered.length} result{filtered.length === 1 ? "" : "s"}</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}