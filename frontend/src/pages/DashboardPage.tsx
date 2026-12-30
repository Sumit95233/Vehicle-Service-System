import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  IndianRupee, ClipboardList, Car, AlertTriangle, Warehouse, BellRing,
  Plus, ArrowUpRight, Box, Camera, RefreshCw,
} from "lucide-react";
import { api } from "../lib/api";
import { cn, formatINR, humanizeStatus } from "../lib/format";
import { useAuth } from "../context/AuthContext";
import { Card, StatCard } from "../components/ui/Display";
import { Button } from "../components/ui/FormControls";
import { LoadingSpinner } from "../components/ui/Feedback";
import { BayStatusWidget, RecentOrdersWidget } from "../components/dashboard/WorkshopWidgets";
import { DatabaseClusterRibbon } from "../components/dashboard/DatabaseClusterPanel";
import type { DashboardSummary, DatabaseClusterStatus, ServiceBay, WorkOrder } from "../types";

const CarShowcase3D = lazy(() =>
  import("../components/three/CarShowcase3D").then((m) => ({ default: m.CarShowcase3D }))
);

const TOOLTIP_STYLE = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--text-primary)",
  backdropFilter: "blur(16px)",
};

export function DashboardPage() {
  const { user, canManage, isStaff } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [cluster, setCluster] = useState<DatabaseClusterStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heroMode, setHeroMode] = useState<"photo" | "3d">("photo");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, b, o, c] = await Promise.all([
        api.get<DashboardSummary>("/analytics/dashboard"),
        api.get<ServiceBay[]>("/bays"),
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

  const statusChartData = summary.order_status_breakdown.filter((d) => d.count > 0).map((d) => ({ name: humanizeStatus(d.status), count: d.count }));
  const bayPieData = [
    { name: "Available", value: bays.filter((b) => b.status === "available").length, color: "#10b981" },
    { name: "Occupied", value: bays.filter((b) => b.status === "occupied").length, color: "#22d3ee" },
    { name: "Maintenance", value: bays.filter((b) => b.status === "maintenance").length, color: "#f59e0b" },
  ].filter((d) => d.value > 0);

  const featuredOrder = orders.find((o) => o.status === "in_progress") || orders[0];
  const badgeText = featuredOrder
    ? `${featuredOrder.bay_code || "BAY-01"} · ${featuredOrder.registration_number}`
    : "BAY-01 · LIVE";

  return (
    <div className="space-y-6">
      {/* Executive Hero Showroom: instant real DSLR photo by default, 1-click toggle to live 3D bay */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="surface-card relative overflow-hidden p-0 grid lg:grid-cols-12"
      >
        <div className="lg:col-span-5 relative z-10 p-6 sm:p-7 flex flex-col justify-between gap-5">
          <div className="pointer-events-none absolute -left-20 -top-20 h-56 w-56 rounded-full bg-cyan-500/16 blur-3xl" />
          <div className="relative space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
              <span className="live-dot" />
              Live Telemetry · {cluster ? `${cluster.online_count}/${cluster.total_count} Isolated DBs` : "Online"}
            </div>
            <h1 className="font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] leading-tight">
              Welcome back, {user?.full_name.split(" ")[0]}
            </h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Manage jobs, bays, parts inventory, and GST billing across five isolated databases. Switch between real showroom view and interactive 3D bay anytime.
            </p>
          </div>
          {canManage && (
            <div className="relative flex flex-wrap gap-2.5">
              <Link to="/vehicles"><Button variant="secondary" size="md"><Car className="h-4 w-4" /> Fleet Registry</Button></Link>
              <Link to="/work-orders"><Button size="md"><Plus className="h-4 w-4" /> New Job Card <ArrowUpRight className="h-3.5 w-3.5" /></Button></Link>
            </div>
          )}
        </div>

        {/* Hero Vehicle Bay */}
        <div className="lg:col-span-7 relative min-h-[260px] lg:min-h-[360px] border-t lg:border-t-0 lg:border-l border-[var(--border-color)] bg-[#080a0e] overflow-hidden">
          {heroMode === "photo" ? (
            <>
              <img
                src="/images/cars/bmw-m4.jpg"
                alt="BMW M4 Competition showroom view"
                className="absolute inset-0 h-full w-full object-cover object-center"
                style={{ filter: "brightness(0.76) saturate(0.78) contrast(1.06)" }}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080a0e]/85 via-transparent to-[#080a0e]/45" />
              <div className="absolute bottom-3.5 left-3.5 z-10 flex items-center gap-2 rounded-full border border-white/15 bg-[#080a0e]/72 backdrop-blur-xl px-3.5 py-1.5 shadow-lg">
                <span className="font-[var(--font-display)] text-xs font-semibold text-white">BMW M4 Competition</span>
                <span className="h-3 w-px bg-white/20" />
                <span className="font-mono text-[10px] text-slate-300">{badgeText}</span>
              </div>
            </>
          ) : (
            <Suspense fallback={<div className="absolute inset-0 bg-[#080a0e]" />}>
              <CarShowcase3D
                compact
                className="absolute inset-0 w-full h-full"
                showControls
                defaultScan={false}
                defaultPaletteId="iom_green"
                plateBadge={badgeText}
              />
            </Suspense>
          )}

          {/* Clean Photo / 3D switcher */}
          <div className="absolute top-3.5 right-3.5 z-20 inline-flex items-center rounded-full border border-white/15 bg-[#080a0e]/75 backdrop-blur-xl p-1 shadow-lg">
            <button
              type="button"
              onClick={() => setHeroMode("photo")}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                heroMode === "photo" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
              )}
            >
              <Camera className="h-3 w-3" /> Photo
            </button>
            <button
              type="button"
              onClick={() => setHeroMode("3d")}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                heroMode === "3d" ? "bg-white text-slate-950" : "text-slate-300 hover:text-white"
              )}
            >
              <Box className="h-3 w-3" /> 3D
            </button>
          </div>
        </div>
      </motion.div>

      {cluster && <DatabaseClusterRibbon cluster={cluster} />}

      {/* 3D Tilt KPI Cards */}
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.08 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4"
      >
        <StatCard label="Total Revenue" value={formatINR(summary.total_revenue)} subtext={`Avg ${formatINR(summary.avg_ticket_value)}`} icon={<IndianRupee className="h-5 w-5" />} tone="success" />
        <StatCard label="Active Orders" value={summary.active_work_orders} subtext={`${summary.completed_this_month} completed`} icon={<ClipboardList className="h-5 w-5" />} tone="copper" />
        <StatCard label="Fleet Vehicles" value={summary.total_vehicles} subtext={`${summary.total_customers} owners`} icon={<Car className="h-5 w-5" />} />
        <StatCard label="Available Bays" value={`${summary.available_bays}/${summary.total_bays}`} subtext="Ready now" icon={<Warehouse className="h-5 w-5" />} />
        <StatCard label="Low Stock" value={summary.low_stock_parts} subtext="Reorder alerts" icon={<AlertTriangle className="h-5 w-5" />} tone={summary.low_stock_parts > 0 ? "warning" : "success"} />
        <StatCard label="Due Reminders" value={summary.overdue_reminders} subtext="Alerts queue" icon={<BellRing className="h-5 w-5" />} tone={summary.overdue_reminders > 0 ? "danger" : "success"} />
      </motion.div>

      {/* Analytics Trio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <div className="mb-4">
            <h2 className="font-[var(--font-display)] text-base font-semibold">Revenue vs Collections</h2>
            <p className="text-xs text-[var(--text-muted)]">6-month billing trend · Pending: {formatINR(summary.outstanding_balance)}</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.revenue_trend}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22d3ee" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#22d3ee" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => formatINR(v)} />
                <Area type="monotone" dataKey="revenue" name="Billed" stroke="#22d3ee" strokeWidth={2.5} fill="url(#revGrad)" isAnimationActive={false} />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#10b981" strokeWidth={2.5} fill="url(#colGrad)" isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-4">
          <div className="mb-4">
            <h2 className="font-[var(--font-display)] text-base font-semibold">Orders by Stage</h2>
            <p className="text-xs text-[var(--text-muted)]">Live workflow distribution</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={98} tick={{ fontSize: 11, fill: "var(--text-muted)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="count" name="Orders" fill="#22d3ee" radius={[0, 6, 6, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2 flex flex-col justify-between">
          <div>
            <h2 className="font-[var(--font-display)] text-base font-semibold">Bay Load</h2>
            <p className="text-xs text-[var(--text-muted)]">{bays.length} total lifts</p>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={bayPieData} dataKey="value" innerRadius={42} outerRadius={62} paddingAngle={4} strokeWidth={0} isAnimationActive={false}>
                  {bayPieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1 text-xs">
            {bayPieData.map((item) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[var(--text-muted)]"><span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} /> {item.name}</span>
                <span className="font-mono font-semibold">{item.value}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6"><BayStatusWidget bays={bays} /></div>
        <div className="xl:col-span-6"><RecentOrdersWidget orders={orders} /></div>
      </div>
    </div>
  );
}