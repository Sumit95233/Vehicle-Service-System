import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  IndianRupee,
  ClipboardList,
  Car,
  AlertTriangle,
  Warehouse,
  BellRing,
  Plus,
} from "lucide-react";
import { api } from "../lib/api";
import { formatINR, humanizeStatus } from "../lib/format";
import { useAuth } from "../context/AuthContext";
import { Card, PageHeader, StatCard } from "../components/ui/Display";
import { Button } from "../components/ui/FormControls";
import { LoadingSpinner } from "../components/ui/Feedback";
import { BayStatusWidget, RecentOrdersWidget } from "../components/dashboard/WorkshopWidgets";
import type { DashboardSummary, ServiceBay, WorkOrder } from "../types";

export function DashboardPage() {
  const { canManage } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [bays, setBays] = useState<ServiceBay[]>([]);
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get<DashboardSummary>("/analytics/dashboard"),
      api.get<ServiceBay[]>("/bays"),
      api.get<WorkOrder[]>("/work-orders"),
    ])
      .then(([s, b, o]) => {
        setSummary(s);
        setBays(b);
        setOrders(o);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading || !summary) return <LoadingSpinner label="Loading workshop telemetry..." />;

  const statusChartData = summary.order_status_breakdown
    .filter((d) => d.count > 0)
    .map((d) => ({ name: humanizeStatus(d.status), count: d.count }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workshop Command Center"
        subtitle="Real-time service operations, fleet status, inventory alerts & GST revenue."
        actions={
          canManage ? (
            <>
              <Link to="/vehicles">
                <Button variant="secondary" size="sm">
                  <Car className="h-4 w-4" /> Fleet
                </Button>
              </Link>
              <Link to="/work-orders">
                <Button size="sm">
                  <Plus className="h-4 w-4" /> New Job Card
                </Button>
              </Link>
            </>
          ) : undefined
        }
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard
          label="Total Revenue"
          value={formatINR(summary.total_revenue)}
          subtext={`Avg ${formatINR(summary.avg_ticket_value)}`}
          icon={<IndianRupee className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Active Orders"
          value={summary.active_work_orders}
          subtext={`${summary.completed_this_month} completed`}
          icon={<ClipboardList className="h-5 w-5" />}
          tone="copper"
        />
        <StatCard
          label="Fleet Vehicles"
          value={summary.total_vehicles}
          subtext={`${summary.total_customers} customers`}
          icon={<Car className="h-5 w-5" />}
        />
        <StatCard
          label="Available Bays"
          value={`${summary.available_bays}/${summary.total_bays}`}
          subtext="Workshop capacity"
          icon={<Warehouse className="h-5 w-5" />}
        />
        <StatCard
          label="Low Stock"
          value={summary.low_stock_parts}
          subtext="Below reorder level"
          icon={<AlertTriangle className="h-5 w-5" />}
          tone={summary.low_stock_parts > 0 ? "warning" : "success"}
        />
        <StatCard
          label="Due Reminders"
          value={summary.overdue_reminders}
          subtext="Maintenance alerts"
          icon={<BellRing className="h-5 w-5" />}
          tone={summary.overdue_reminders > 0 ? "danger" : "success"}
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-[var(--font-display)] text-base font-semibold">Revenue vs Collections (6 Months)</h2>
              <p className="text-xs text-[var(--text-muted)]">Outstanding balance: {formatINR(summary.outstanding_balance)}</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.revenue_trend}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#e87a45" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#e87a45" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip
                  contentStyle={{ background: "#111723", border: "1px solid #2d3c56", borderRadius: 10, fontSize: 12 }}
                  formatter={(v: number) => formatINR(v)}
                />
                <Area type="monotone" dataKey="revenue" name="Billed" stroke="#e87a45" strokeWidth={2} fill="url(#revGrad)" />
                <Area type="monotone" dataKey="collected" name="Collected" stroke="#10b981" strokeWidth={2} fill="url(#colGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-5">
          <div className="mb-4">
            <h2 className="font-[var(--font-display)] text-base font-semibold">Orders by Workflow Stage</h2>
            <p className="text-xs text-[var(--text-muted)]">Current distribution across all job cards</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusChartData} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="name" width={105} tick={{ fontSize: 12, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "#111723", border: "1px solid #2d3c56", borderRadius: 10, fontSize: 12 }} />
                <Bar dataKey="count" name="Orders" fill="#e87a45" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Live Widgets */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6">
          <BayStatusWidget bays={bays} />
        </div>
        <div className="xl:col-span-6">
          <RecentOrdersWidget orders={orders} />
        </div>
      </div>
    </div>
  );
}
