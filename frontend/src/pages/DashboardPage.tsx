import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  IndianRupee, ClipboardList, Car, AlertTriangle, Warehouse, BellRing,
  Plus, ArrowUpRight, RefreshCw, RotateCcw, RotateCw, Flame, Fuel,
} from "lucide-react";
import { api } from "../lib/api";
import { cn, formatINR, humanizeStatus } from "../lib/format";
import { useAuth } from "../context/AuthContext";
import { Card, StatCard } from "../components/ui/Display";
import { Button } from "../components/ui/FormControls";
import { LoadingSpinner } from "../components/ui/Feedback";
import { BayStatusWidget, RecentOrdersWidget } from "../components/dashboard/WorkshopWidgets";
import { DatabaseClusterRibbon } from "../components/dashboard/DatabaseClusterPanel";
import {
  BRAKE_CAMERA_PRESETS,
  SCULPTURE_FINISHES,
  type BrakeCameraPresetId,
  type BrakeTelemetry,
  type JetBlackHeroHandle,
  type SculptureFinishId,
} from "../components/three/JetBlackHero3D";
import type { DashboardSummary, DatabaseClusterStatus, ServiceBay, WorkOrder } from "../types";

const JetBlackHero3D = lazy(() =>
  import("../components/three/JetBlackHero3D").then((m) => ({ default: m.JetBlackHero3D }))
);

const STUDIO_EASE = [0.32, 0.72, 0, 1] as const;

const TOOLTIP_STYLE = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--text-primary)",
};

export function DashboardPage() {
  const { user, canManage, isStaff } = useAuth();
  const heroRef = useRef<JetBlackHeroHandle>(null);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [cluster, setCluster] = useState<DatabaseClusterStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [finishId, setFinishId] = useState<SculptureFinishId>("cherry_ceramic");
  const [cameraPreset, setCameraPreset] = useState<BrakeCameraPresetId>("overview");
  const [spinOn, setSpinOn] = useState(true);
  const [heatOn, setHeatOn] = useState(false);
  const [telemetry, setTelemetry] = useState<BrakeTelemetry>({ rpm: 212, tempC: 66, torqueNm: 22 });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, b, o, c] = await Promise.all([
        api.get<DashboardSummary>("/analytics/dashboard"),
        isStaff ? api.get<ServiceBay[]>("/bays") : Promise.resolve([]),
        api.get<WorkOrder[]>("/work-orders"),
        isStaff ? api.get<DatabaseClusterStatus>("/system/databases") : Promise.resolve(null),
      ]);
      setSummary(s);
      setBays(b);
      setOrders(o);
      setCluster(c);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load dashboard telemetry.");
    } finally {
      setLoading(false);
    }
  }, [isStaff]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) return <LoadingSpinner label="Syncing telemetry across 5 databases..." />;

  if (error || !summary) {
    return (
      <div className="surface-card p-8 text-center space-y-4 max-w-lg mx-auto mt-12">
        <AlertTriangle className="h-8 w-8 mx-auto text-amber-400" />
        <div className="space-y-1">
          <h1 className="font-[var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Unable to load dashboard
          </h1>
          <p className="text-sm text-[var(--text-muted)]">{error || "Telemetry data is unavailable right now."}</p>
        </div>
        <Button onClick={() => void loadDashboard()}>
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </div>
    );
  }

  const statusChartData = summary.order_status_breakdown
    .filter((d) => d.count > 0)
    .map((d) => ({ name: humanizeStatus(d.status), count: d.count }));

  const bayPieData = [
    { name: "Available", value: bays.filter((b) => b.status === "available").length, color: "#9ca3af" },
    { name: "Occupied", value: bays.filter((b) => b.status === "occupied").length, color: "#d92646" },
    { name: "Maintenance", value: bays.filter((b) => b.status === "maintenance").length, color: "#4b505c" },
  ].filter((d) => d.value > 0);

  const featuredOrder = orders.find((o) => o.status === "in_progress") || orders[0];
  const badgeText = featuredOrder
    ? `${featuredOrder.bay_code || "BAY-01"} · ${featuredOrder.registration_number}`
    : isStaff ? "BAY-01 · LIVE" : "MY GARAGE · LIVE";

  return (
    <div className="space-y-6">
      {/* Concentric Double-Bezel Hero Stage */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: STUDIO_EASE }}
        className="bezel-shell"
      >
        <div className="bezel-core surface-card relative p-0 grid lg:grid-cols-12 border-0 rounded-[20px]"><div className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] z-20 overflow-hidden"><div className="relative h-full w-full cherry-scanline" /></div>
          <div className="lg:col-span-5 relative z-10 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="pointer-events-none absolute -left-20 -top-20 h-60 w-60 rounded-full bg-[#c81e3a]/16 blur-3xl" />
            <div className="relative space-y-3.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <span className="live-dot" />
                {cluster
                  ? `Live Telemetry · ${cluster.online_count}/${cluster.total_count} Isolated DBs`
                  : "Owner Portal · Scoped to Your Fleet"}
              </div>
              <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl xl:text-[34px] font-bold tracking-[-0.025em] text-[var(--text-primary)] leading-[1.08]">
                Welcome back, {user?.full_name.split(" ")[0]}
              </h1>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed max-w-sm">
                {isStaff
                  ? "Orchestrate job cards, workshop bays, spare parts, and GST billing across five isolated databases. Switch camera angles to inspect the 3D brake assembly."
                  : "Track your vehicles, active service job cards, GST invoices, and upcoming maintenance reminders in one calm workspace."}
              </p>
            </div>
            <div className="relative flex flex-wrap items-center gap-2.5">
              <Link to="/vehicles">
                <Button variant="secondary" size="md" className="rounded-full px-4">
                  <Car className="h-4 w-4" /> {isStaff ? "Fleet Registry" : "My Vehicles"}
                </Button>
              </Link>
              {canManage ? (
                <Link
                  to="/work-orders"
                  className="group btn-cherry inline-flex items-center gap-2.5 rounded-full py-1.5 pl-4 pr-1.5 text-sm font-semibold"
                >
                  <Plus className="h-4 w-4" />
                  <span>New Job Card</span>
                  <span className="cta-icon-disc h-7 w-7">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ) : (
                <Link
                  to="/invoices"
                  className="group btn-cherry inline-flex items-center gap-2.5 rounded-full py-1.5 pl-4 pr-1.5 text-sm font-semibold"
                >
                  <IndianRupee className="h-4 w-4" />
                  <span>My Invoices</span>
                  <span className="cta-icon-disc h-7 w-7">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 hud-bracket relative min-h-[296px] lg:min-h-[364px] border-t lg:border-t-0 lg:border-l border-[var(--border-color)] bg-[#050507] overflow-hidden">
            <Suspense fallback={<div className="absolute inset-0 bg-[#050507]" />}>
              <JetBlackHero3D
                ref={heroRef}
                compact
                onTelemetry={setTelemetry}
                className="absolute inset-0 w-full h-full"
                defaultFinishId="cherry_ceramic"
              />
            </Suspense>

            <div className="pointer-events-none absolute top-3.5 right-3.5 z-10 hidden sm:flex items-center gap-2.5 rounded-full border border-white/12 bg-[#0b0b0f]/80 backdrop-blur-xl px-3 py-1 font-mono text-[10px]">
              <span className="text-[#c5cad3] tabular-nums">{telemetry.rpm} <span className="text-[#727884]">RPM</span></span>
              <span className="h-2.5 w-px bg-white/15" />
              <span className={cn("tabular-nums font-semibold", heatOn ? "text-[#ff6b81]" : "text-[#c5cad3]")}>{telemetry.tempC}°C</span>
            </div>

            <div className="pointer-events-none absolute bottom-3 right-3 z-10 hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0b0f]/78 backdrop-blur-xl px-3 py-1 font-mono text-[10px] text-[#c5cad3]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d92646] shadow-[0_0_8px_#d92646]" />
              <span>{badgeText}</span>
            </div>

            {/* Camera focus preset rail */}
            <div
              role="group"
              aria-label="Dashboard 3D camera angles"
              className="absolute top-3.5 left-3.5 z-10 hidden sm:inline-flex items-center gap-0.5 rounded-full border border-white/12 bg-[#0b0b0f]/76 backdrop-blur-xl p-0.5"
            >
              {BRAKE_CAMERA_PRESETS.map((preset) => {
                const active = cameraPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCameraPreset(preset.id);
                      heroRef.current?.setCameraPreset(preset.id);
                    }}
                    className={cn(
                      "relative rounded-full px-2.5 py-1 text-[10px] font-medium transition-colors cursor-pointer",
                      active ? "text-white" : "text-[#9ca2ad] hover:text-white"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="dash-cam-pill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#c81e3a]/32 border border-[#d92646]/45"
                      />
                    )}
                    <span className="relative z-10">{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-1.5 rounded-full border border-white/12 bg-[#0b0b0f]/80 backdrop-blur-xl px-2.5 py-1.5 shadow-lg">
              <div className="flex items-center gap-1 pr-1">
                {SCULPTURE_FINISHES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    title={f.label}
                    aria-label={`Brake spec: ${f.label}`}
                    aria-pressed={finishId === f.id}
                    onClick={() => {
                      setFinishId(f.id);
                      heroRef.current?.setFinishById(f.id);
                    }}
                    className={cn(
                      "h-3.5 w-3.5 rounded-full border transition-all cursor-pointer",
                      finishId === f.id
                        ? "border-[#e11d48] scale-115 ring-2 ring-[#e11d48]/35"
                        : "border-white/25 hover:scale-110"
                    )}
                    style={{ background: f.swatch }}
                  />
                ))}
              </div>
              <span className="h-3 w-px bg-white/15" />
              <button
                type="button"
                title="Reset view"
                aria-label="Reset 3D view"
                onClick={() => {
                  setCameraPreset("overview");
                  heroRef.current?.resetView();
                }}
                className="rounded-full p-1 text-[#9ca2ad] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                title="Toggle rotation"
                aria-pressed={spinOn}
                onClick={() => setSpinOn(heroRef.current?.toggleOrbit() ?? !spinOn)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer",
                  spinOn ? "bg-[#c81e3a]/25 text-[#ffccd5] border border-[#d92646]/35" : "text-[#9ca2ad] hover:bg-white/10"
                )}
              >
                <RotateCw className={cn("h-2.5 w-2.5", spinOn && "animate-spin")} style={{ animationDuration: "12s" }} />
                Spin
              </button>
              <button
                type="button"
                title="Toggle high-RPM thermal heat glow"
                aria-pressed={heatOn}
                onClick={() => setHeatOn(heroRef.current?.toggleSurge() ?? !heatOn)}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer",
                  heatOn ? "bg-[#c81e3a]/30 text-[#ffccd5] border border-[#d92646]/45" : "text-[#9ca2ad] hover:bg-white/10"
                )}
              >
                <Flame className={cn("h-2.5 w-2.5", heatOn && "text-[#ff8fa3]")} />
                {heatOn ? "Heat ON" : "RPM Heat"}
              </button>
            </div>
          </div>
        </div>
      </motion.div>

      {cluster && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.06, ease: STUDIO_EASE }}
        >
          <DatabaseClusterRibbon cluster={cluster} />
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.48, delay: 0.11, ease: STUDIO_EASE }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
      >
        <StatCard to="/invoices" label={isStaff ? "Total Revenue" : "My Total Spend"} value={formatINR(summary.total_revenue)} subtext={`Avg ${formatINR(summary.avg_ticket_value)}`} icon={<IndianRupee className="h-5 w-5" />} tone="success" />
        <StatCard to="/work-orders" label={isStaff ? "Active Orders" : "My Active Orders"} value={summary.active_work_orders} subtext={`${summary.completed_this_month} completed`} icon={<ClipboardList className="h-5 w-5" />} tone="copper" />
        <StatCard to="/vehicles" label={isStaff ? "Fleet Vehicles" : "My Vehicles"} value={summary.total_vehicles} subtext={isStaff ? `${summary.total_customers} owners` : "Registered"} icon={<Car className="h-5 w-5" />} />
        {isStaff ? (
          <>
            <StatCard to="/services" label="Available Bays" value={`${summary.available_bays}/${summary.total_bays}`} subtext="Ready now" icon={<Warehouse className="h-5 w-5" />} />
            <StatCard to="/inventory" label="Low Stock" value={summary.low_stock_parts} subtext="Reorder alerts" icon={<AlertTriangle className="h-5 w-5" />} tone={summary.low_stock_parts > 0 ? "warning" : "success"} />
          </>
        ) : (
          <StatCard to="/maintenance" label="Fuel Spend" value={formatINR(summary.fuel_spend_total)} subtext="Logged fill-ups" icon={<Fuel className="h-5 w-5" />} />
        )}
        <StatCard to="/maintenance" label="Due Reminders" value={summary.overdue_reminders} subtext="Alerts queue" icon={<BellRing className="h-5 w-5" />} tone={summary.overdue_reminders > 0 ? "danger" : "success"} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.16, ease: STUDIO_EASE }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5"
      >
        <Card className={isStaff ? "lg:col-span-5" : "lg:col-span-7"}>
          <div className="mb-4">
            <h2 className="font-[var(--font-display)] text-base font-semibold">{isStaff ? "Revenue vs Collections" : "Billed vs Paid"}</h2>
            <p className="text-xs text-[var(--text-muted)]">6-month billing trend · Pending: {formatINR(summary.outstanding_balance)}</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.revenue_trend}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d92646" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#d92646" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#9ca3af" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#9ca3af" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => formatINR(v)} />
                <Area type="monotone" dataKey="revenue" name="Billed" stroke="#d92646" strokeWidth={2.5} fill="url(#revGrad)" isAnimationActive={false} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#9ca3af" strokeWidth={2.5} fill="url(#colGrad)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className={isStaff ? "lg:col-span-4" : "lg:col-span-5"}>
          <div className="mb-4">
            <h2 className="font-[var(--font-display)] text-base font-semibold">Orders by Stage</h2>
            <p className="text-xs text-[var(--text-muted)]">Live workflow distribution</p>
          </div>
          {statusChartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">No service orders recorded yet.</div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusChartData} layout="vertical" margin={{ left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                  <YAxis type="category" dataKey="name" width={98} tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Orders" fill="#d92646" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {isStaff && (
          <Card className="lg:col-span-3 flex flex-col justify-between">
            <div>
              <h2 className="font-[var(--font-display)] text-base font-semibold">Bay Load</h2>
              <p className="text-xs text-[var(--text-muted)]">{bays.length} total lifts</p>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={bayPieData} dataKey="value" innerRadius={44} outerRadius={64} paddingAngle={4} strokeWidth={0} isAnimationActive={false}>
                    {bayPieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 text-xs">
              {bayPieData.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[var(--text-muted)]">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} /> {item.name}
                  </span>
                  <span className="font-mono font-semibold">{item.value}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </motion.div>

      <div className={cn("grid grid-cols-1 gap-5", isStaff && "xl:grid-cols-12")}>
        {isStaff && <div className="xl:col-span-6"><BayStatusWidget bays={bays} /></div>}
        <div className={isStaff ? "xl:col-span-6" : ""}><RecentOrdersWidget orders={orders} /></div>
      </div>
    </div>
  );
}