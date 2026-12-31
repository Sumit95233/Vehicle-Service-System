import { useEffect, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  LayoutDashboard, ClipboardList, Car, Users, Package, Wrench, Receipt,
  CalendarClock, BarChart3, Sun, Moon, LogOut, Menu, X, Search, Gauge, Database,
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
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [dbBadge, setDbBadge] = useState<{ online: number; total: number; checked: boolean; error: boolean }>({ online: 5, total: 5, checked: false, error: false });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
        setSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let active = true;
    const checkHealth = () => {
      api.get<{ databases_online: number; databases_total: number }>("/health")
        .then((h) => {
          if (active) setDbBadge({ online: h.databases_online, total: h.databases_total, checked: true, error: false });
        })
        .catch(() => {
          if (active) setDbBadge((prev) => ({ ...prev, online: 0, checked: true, error: true }));
        });
    };
    checkHealth();
    const timer = window.setInterval(checkHealth, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const visibleNav = isStaff
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => ["/", "/vehicles", "/work-orders", "/invoices", "/maintenance"].includes(item.to));

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[var(--border-color)] px-5">
        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/14 bg-gradient-to-br from-[#23252c] to-[#0b0b0e] text-white shadow-[0_6px_18px_-8px_rgba(200,30,58,0.45),inset_0_1px_0_rgba(255,255,255,0.16)]">
          <Gauge className="h-5 w-5" strokeWidth={2.1} /><span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-[#d92646] shadow-[0_0_8px_#d92646]" />
        </div>
        <div className="leading-tight min-w-0">
          <p className="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--text-primary)] truncate">AutoPulse</p>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--text-muted)] truncate">Fleet &amp; Service OS</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5 scrollbar-thin">
        <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">Operations</p>
        {visibleNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                "relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] font-medium transition-colors",
                isActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <motion.span
                    layoutId="sidebar-active-rail"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[var(--accent)]"
                  />
                )}
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="shrink-0 p-3 space-y-2 border-t border-[var(--border-color)]">
        <Link to="/analytics" onClick={() => setSidebarOpen(false)} className={cn(
          "flex items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] transition-colors",
          dbBadge.error || dbBadge.online < dbBadge.total
            ? "border-amber-500/30 bg-amber-500/10 hover:border-amber-500/50"
            : "border-emerald-500/20 bg-emerald-500/5 hover:border-emerald-500/40"
        )}>
          <span className={cn(
            "flex items-center gap-2 font-medium",
            dbBadge.error || dbBadge.online < dbBadge.total
              ? "text-amber-700 dark:text-amber-300"
              : "text-emerald-600 dark:text-emerald-300"
          )}>
            {dbBadge.error || dbBadge.online < dbBadge.total
              ? <span className="h-2 w-2 rounded-full bg-amber-500" />
              : <span className="live-dot" />}
            <span>{dbBadge.error ? "API Unreachable" : `${dbBadge.online}/${dbBadge.total} DBs Online`}</span>
          </span>
          <Database className={cn("h-3.5 w-3.5 shrink-0", dbBadge.error || dbBadge.online < dbBadge.total ? "text-amber-500" : "text-emerald-500")} />
        </Link>

        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#9f122a] to-[#1a1b20] text-xs font-bold text-white border border-white/10">
              {user?.full_name.split(" ").map((w) => w[0]).join("").slice(0, 2)}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{user?.full_name}</p>
              <p className="text-[11px] text-[var(--text-muted)] truncate">{user?.email}</p>
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-[var(--border-color)] flex items-center justify-between">
            <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              {user ? humanizeStatus(user.role) : ""}
            </span>
            <button onClick={() => { logout(); navigate("/login"); }} className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-rose-400 cursor-pointer transition-colors">
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex relative">
      <a href="#main-content" className="skip-link no-print">Skip to main content</a>
      <FluidBackdrop />
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur-md sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      <AnimatePresence>
        {sidebarOpen && (
          <div className="no-print fixed inset-0 z-40 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-black/65 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -272 }}
              animate={{ x: 0 }}
              exit={{ x: -272 }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="relative z-10 flex h-full w-64 flex-col bg-[var(--bg-surface)]/98 backdrop-blur-2xl border-r border-[var(--border-color)] shadow-2xl"
            >
              <button
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation menu"
                className="absolute right-3 top-4 z-20 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/80 backdrop-blur-xl px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
            <button onClick={() => setPaletteOpen(true)} className="sm:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer" aria-label="Quick search">
              <Search className="h-4 w-4" />
            </button>
            <button onClick={() => setPaletteOpen(true)} className="hidden sm:flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)]/80 px-3.5 py-2 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] cursor-pointer w-64 md:w-72 transition-colors">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1 text-left truncate">Jump to vehicles, orders, DBs...</span>
              <kbd className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-mono shrink-0">⌘K</kbd>
            </button>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link to="/analytics" className={cn(
              "hidden md:inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium whitespace-nowrap transition-colors",
              dbBadge.error || dbBadge.online < dbBadge.total
                ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                : "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
            )}>
              {dbBadge.error || dbBadge.online < dbBadge.total
                ? <span className="h-2 w-2 rounded-full bg-amber-500" />
                : <span className="live-dot" />}
              {dbBadge.error ? "Cluster Offline" : `Multi-DB Cluster: ${dbBadge.online}/${dbBadge.total}`}
            </Link>
            <button onClick={toggleTheme} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer transition-colors" aria-label="Toggle color theme">
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1480px] w-full mx-auto min-w-0 focus:outline-none">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
