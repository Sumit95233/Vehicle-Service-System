import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  Car,
  Users,
  Package,
  Wrench,
  Receipt,
  CalendarClock,
  BarChart3,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Search,
  Gauge,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { cn, humanizeStatus } from "../../lib/format";
import { CommandPalette } from "./CommandPalette";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/work-orders", label: "Work Orders", icon: ClipboardList },
  { to: "/vehicles", label: "Vehicles", icon: Car },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/services", label: "Services & Bays", icon: Wrench },
  { to: "/inventory", label: "Parts Inventory", icon: Package },
  { to: "/invoices", label: "Invoices", icon: Receipt },
  { to: "/maintenance", label: "Maintenance & Fuel", icon: CalendarClock },
  { to: "/analytics", label: "Analytics & Audit", icon: BarChart3 },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout, isStaff } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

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

  const visibleNav = isStaff
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => ["/", "/vehicles", "/work-orders", "/invoices", "/maintenance"].includes(item.to));

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border-color)] px-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
          <Gauge className="h-5 w-5" />
        </div>
        <div className="leading-tight">
          <p className="font-[var(--font-display)] text-base font-bold tracking-tight text-[var(--text-primary)]">
            AutoPulse
          </p>
          <p className="text-[10px] uppercase tracking-widest text-[var(--text-muted)]">Fleet & Service Ops</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin">
        {visibleNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[var(--border-color)] p-3">
        <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
          <p className="text-sm font-medium text-[var(--text-primary)] truncate">{user?.full_name}</p>
          <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
          <div className="mt-2.5 flex items-center justify-between">
            <span className="rounded-md bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--accent)]">
              {user ? humanizeStatus(user.role) : ""}
            </span>
            <button
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-[var(--border-color)] bg-[var(--bg-surface)] sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden">
          <div className="fixed inset-0 bg-black/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex h-full w-64 flex-col bg-[var(--bg-surface)] border-r border-[var(--border-color)]">
            <button
              onClick={() => setSidebarOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/85 backdrop-blur-md px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:border-[var(--border-strong)] cursor-pointer w-64"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="flex-1 text-left">Quick jump...</span>
              <kbd className="rounded border border-[var(--border-color)] px-1.5 py-0.5 text-[10px]">Ctrl K</kbd>
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
