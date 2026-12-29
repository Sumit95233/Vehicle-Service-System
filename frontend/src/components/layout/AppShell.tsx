import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, ClipboardList, Car, Users, Package, Wrench, Receipt,
  CalendarClock, BarChart3, Sun, Moon, LogOut, Menu, X, Search, Droplets, Database,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { api } from "../../lib/api";
import { cn, humanizeStatus } from "../../lib/format";
import { CommandPalette } from "./CommandPalette";
import { FluidBackdrop } from "../ui/FluidBackdrop";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/work-orders", label: "Work Orders", icon: ClipboardList },
  { to: "/vehicles", label: "Vehicles", icon: Car },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/services", label: "Services & Bays", icon: Wrench },
  { to: "/inventory", label: "Parts Inventory", icon: Package },
  { to: "/invoices", label: "Invoices", icon: Receipt },
  { to: "/maintenance", label: "Maintenance & Fuel", icon: CalendarClock },
  { to: "/analytics", label: "Analytics & DBs", icon: BarChart3 },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, isStaff } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dbBadge, setDbBadge] = useState<{ online: number; total: number }>({ online: 5, total: 5 });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    api.get<{ databases_online: number; databases_total: number }>("/health")
      .then((h) => setDbBadge({ online: h.databases_online, total: h.databases_total }))
      .catch(() => {});
  }, []);

  const visibleNav = isStaff
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => ["/", "/vehicles", "/work-orders", "/invoices", "/maintenance"].includes(item.to));

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-3 border-b border-[var(--border-color)] px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-emerald-500 text-white shadow-[0_0_22px_rgba(34,211,238,0.4)]">
          <Droplets className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <p className="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--text-primary)]">AutoPulse</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">Fluid Service OS</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin">
        <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Operations</p>
        {visibleNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                isActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent)] shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--accent)]" />}
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="p-3 space-y-2.5 border-t border-[var(--border-color)]">
        <Link to="/analytics" className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-[11px] hover:border-emerald-500/40 transition-colors">
          <span className="flex items-center gap-2 font-medium text-emerald-600 dark:text-emerald-300">
            <span className="live-dot" />
            <span>{dbBadge.online}/{dbBadge.total} DBs Online</span>
          </span>
          <Database className="h-3.5 w-3.5 text-emerald-500" />
        </Link>

        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-900 text-xs font-bold text-white border border-white/10">
              {user?.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{user?.full_name}</p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">{user?.email}</p>
            </div>
          </div>
          <div className="mt-2.5 pt-2 border-t border-[var(--border-color)] flex items-center justify-between">
            <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              {user ? humanizeStatus(user.role) : ""}
            </span>
            <button onClick={() => { logout(); navigate("/login"); }} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer">
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex relative">
      <FluidBackdrop />
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur-md sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-[var(--bg-surface)] border-r border-[var(--border-color)]">
            <button onClick={() => setSidebarOpen(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"><X className="h-4 w-4" /></button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/75 backdrop-blur-xl px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
            <button onClick={() => setPaletteOpen(true)} className="hidden sm:flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)]/80 px-3.5 py-2 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] cursor-pointer w-72 transition-colors">
              <Search className="h-3.5 w-3.5" />
              <span className="flex-1 text-left">Jump to vehicles, orders, DBs...</span>
              <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono">⌘K</kbd>
            </button>
          </div>
          <div className="flex items-center gap-2.5">
            <Link to="/analytics" className="hidden md:inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
              <span className="live-dot" />
              Multi-DB Cluster: {dbBadge.online}/{dbBadge.total}
            </Link>
            <button onClick={toggleTheme} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-colors" aria-label="Toggle color theme">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto animate-fade-up">{children}</main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
