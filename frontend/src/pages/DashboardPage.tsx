import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { IndianRupee, ClipboardList, Car, AlertTriangle, Warehouse, BellRing, Plus, ArrowUpRight } from "lucide-react";
import { api } from "../lib/api";
import { formatINR, humanizeStatus } from "../lib/format";
import { useAuth } from "../context/AuthContext";
import { Card, StatCard } from "../components/ui/Display";
import { Button } from "../components/ui/FormControls";
import { LoadingSpinner } from "../components/ui/Feedback";
import { BayStatusWidget, RecentOrdersWidget } from "../components/dashboard/WorkshopWidgets";
import { DatabaseClusterRibbon } from "../components/dashboard/DatabaseClusterPanel";
import type { DashboardSummary, DatabaseClusterStatus, ServiceBay, WorkOrder } from "../types";

export function DashboardPage() {
  const { user, canManage } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [cluster, setCluster] = useState<DatabaseClusterStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<DashboardSummary>("/analytics/dashboard"),
      api.get<ServiceBay[]>("/bays"),
      api.get<WorkOrder[]>("/work-orders"),
      api.get<DatabaseClusterStatus>("/system/databases"),
    ]).then(([s, b, o, c]) => { setSummary(s); setBays(b); setOrders(o); setCluster(c); }).finally(() => setLoading(false));
  }, []);

  if (loading || !summary) return <LoadingSpinner label="Syncing telemetry across 5 databases..." />;

  const statusChartData = summary.order_status_breakdown.filter((d) => d.count > 0).map((d) => ({ name: humanizeStatus(d.status), count: d.count }));
  const bayPieData = [
    { name: "Available", value: bays.filter((b) => b.status === "available").length, color: "#10b981" },
    { name: "Occupied", value: bays.filter((b) => b.status === "occupied").length, color: "#ec7d47" },
    { name: "Maintenance", value: bays.filter((b) => b.status === "maintenance").length, color: "#f59e0b" },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      <div className="surface-card relative overflow-hidden p-6 sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-orange-500/15 blur-3xl" />
        <div className="pointer-events-none absolute right-40 -bottom-24 h-48 w-48 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-300">
              <span className="live-dot" />
              Workshop Live · {cluster ? `${cluster.online_count}/${cluster.total_count} Isolated DBs Online` : "Online"}
            </div>
            <h1 className="mt-3 font-[var(--font-display)] text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Welcome back, {user?.full_name.split(" ")[0]}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-muted)] max-w-xl">
              Real-time service center telemetry — identity, fleet, workshop, billing &amp; audit streams running on separate databases.
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap gap-2.5">
              <Link to="/vehicles"><Button variant="secondary" size="md"><Car className="h-4 w-4" /> Fleet Registry</Button></Link>
              <Link to="/work-orders"><Button size="md"><Plus className="h-4 w-4" /> New Job Card <ArrowUpRight className="h-3.5 w-3.5" /></Button></Link>
            </div>
          )}
        </div>
      </div>

      {cluster && <DatabaseClusterRibbon cluster={cluster} />}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Total Revenue" value={formatINR(summary.total_revenue)} subtext={`Avg ${formatINR(summary.avg_ticket_value)}`} icon={<IndianRupee className="h-5 w-5" />} tone="success" />
        <StatCard label="Active Orders" value={summary.active_work_orders} subtext={`${summary.completed_this_month} completed`} icon={<ClipboardList className="h-5 w-5" />} tone="copper" />
        <StatCard label="Fleet Vehicles" value={summary.total_vehicles} subtext={`${summary.total_customers} owners`} icon={<Car className="h-5 w-5" />} />
        <StatCard label="Available Bays" value={`${summary.available_bays}/${summary.total_bays}`} subtext="Ready for intake" icon={<Warehouse className="h-5 w-5" />} />
        <StatCard label="Low Stock" value={summary.low_stock_parts} subtext="Reorder alerts" icon={<AlertTriangle className="h-5 w-5" />} tone={summary.low_stock_parts > 0 ? "warning" : "success"} />
        <StatCard label="Due Reminders" value={summary.overdue_reminders} subtext="Maintenance queue" icon={<BellRing className="h-5 w-5" />} tone={summary.overdue_reminders > 0 ? "danger" : "success"} />
      </div>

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
                    <stop offset="5%" stopColor="#ec7d47" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#ec7d47" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#8b9bb4" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#8b9bb4" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip contentStyle={{ background: "#0e141f", border: "1px solid rgba(148,163,184,0.22)", borderRadius: 12, fontSize: 12 }} formatter={(v: number) => formatINR(v)} />
                <Area type="monotone" dataKey="revenue" name="Billed" stroke="#ec7d47" strokeWidth={2.5} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#10b981" strokeWidth={2.5} fill="url(#colGrad)" />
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
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#8b9bb4" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={98} tick={{ fontSize: 11, fill: "#8b9bb4" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "#0e141f", border: "1px solid rgba(148,163,184,0.22)", borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="count" name="Orders" fill="#ec7d47" radius={[0, 6, 6, 0]} />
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
                <Pie data={bayPieData} dataKey="value" innerRadius={42} outerRadius={62} paddingAngle={4} strokeWidth={0}>
                  {bayPieData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#0e141f", border: "1px solid rgba(148,163,184,0.22)", borderRadius: 10, fontSize: 12 }} />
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
