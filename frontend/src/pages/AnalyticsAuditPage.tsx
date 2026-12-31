import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { AlertTriangle, Database, Fuel, RefreshCw, ShieldCheck, TrendingUp } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { formatDateTime, formatINR } from "../lib/format";
import { Badge, Card, PageHeader, StatCard } from "../components/ui/Display";
import { Button } from "../components/ui/FormControls";
import { DataTable, type Column } from "../components/ui/DataTable";
import { LoadingSpinner } from "../components/ui/Feedback";
import { DatabaseClusterDetail } from "../components/dashboard/DatabaseClusterPanel";
import type { AuditLog, DashboardSummary, DatabaseClusterStatus } from "../types";

const TOOLTIP_STYLE = {
  background: "var(--bg-surface)",
  border: "1px solid var(--border-strong)",
  borderRadius: 12,
  fontSize: 12,
  color: "var(--text-primary)",
  backdropFilter: "blur(16px)",
};

export function AnalyticsAuditPage() {
  const { canManage, isStaff } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [cluster, setCluster] = useState<DatabaseClusterStatus | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    if (!isStaff) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [s, c, l] = await Promise.all([
        api.get<DashboardSummary>("/analytics/dashboard"),
        api.get<DatabaseClusterStatus>("/system/databases"),
        canManage ? api.get<AuditLog[]>("/audit-logs?limit=40") : Promise.resolve([]),
      ]);
      setSummary(s);
      setCluster(c);
      setLogs(l);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics data.");
    } finally {
      setLoading(false);
    }
  }, [canManage, isStaff]);

  const loadCluster = useCallback(async () => {
    setRefreshing(true);
    try {
      setCluster(await api.get<DatabaseClusterStatus>("/system/databases"));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!isStaff) {
    return (
      <div className="surface-card p-8 text-center space-y-4 max-w-md mx-auto mt-12">
        <ShieldCheck className="h-8 w-8 mx-auto text-[var(--accent)]" />
        <div className="space-y-1">
          <h1 className="font-[var(--font-display)] text-lg font-semibold">Staff access required</h1>
          <p className="text-sm text-[var(--text-muted)]">Database cluster telemetry and audit logs are restricted to workshop staff.</p>
        </div>
        <Link to="/"><Button>Return to Dashboard</Button></Link>
      </div>
    );
  }

  if (loading) return <LoadingSpinner label="Inspecting analytics & database cluster..." />;

  if (error || !summary) {
    return (
      <div className="surface-card p-8 text-center space-y-4 max-w-lg mx-auto mt-12">
        <AlertTriangle className="h-8 w-8 mx-auto text-amber-400" />
        <div className="space-y-1">
          <h1 className="font-[var(--font-display)] text-lg font-semibold text-[var(--text-primary)]">
            Unable to load analytics
          </h1>
          <p className="text-sm text-[var(--text-muted)]">{error || "Telemetry service is unavailable."}</p>
        </div>
        <Button onClick={() => void loadAll()}>
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </div>
    );
  }

  const auditCols: Column<AuditLog>[] = [
    {
      key: "time",
      header: "Timestamp",
      sortValue: (l) => l.created_at,
      render: (l) => <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">{formatDateTime(l.created_at)}</span>,
    },
    {
      key: "actor",
      header: "Actor",
      sortValue: (l) => l.actor_email,
      render: (l) => <span className="text-xs font-medium">{l.actor_email}</span>,
    },
    {
      key: "action",
      header: "Action",
      sortValue: (l) => l.action,
      render: (l) => <Badge variant="info">{l.action}</Badge>,
    },
    {
      key: "summary",
      header: "Summary",
      sortValue: (l) => l.summary,
      render: (l) => <span className="text-xs text-[var(--text-secondary)]">{l.summary}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics, Multi-DB Cluster & Audit" subtitle="Monitor all five isolated domain databases, revenue drivers, technician load, and telemetry.db logs." />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard label="Billed Revenue" value={formatINR(summary.total_revenue)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Fleet Fuel Spend" value={formatINR(summary.fuel_spend_total)} icon={<Fuel className="h-5 w-5" />} tone="copper" />
        <StatCard label="Active Databases" value={cluster ? `${cluster.online_count}/${cluster.total_count}` : "—"} subtext="WAL mode" icon={<Database className="h-5 w-5" />} tone="success" />
        <StatCard label="Audit Events" value={logs.length} subtext="telemetry.db" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      {cluster && <DatabaseClusterDetail cluster={cluster} onRefresh={loadCluster} refreshing={refreshing} />}

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <h2 className="font-[var(--font-display)] text-base font-semibold mb-4">Top Services by Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.top_services} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "var(--text-muted)" }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={145} tick={{ fontSize: 10, fill: "var(--text-muted)" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="revenue" name="Revenue" fill="#d92646" radius={[0, 6, 6, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h2 className="font-[var(--font-display)] text-base font-semibold mb-4">Technician Workload</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.mechanic_workload}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--text-muted)" }} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="active_orders" name="Active Orders" fill="#d92646" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="completed_orders" name="Completed" fill="#9ca3af" radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {canManage && (
        <div className="space-y-3">
          <h2 className="font-[var(--font-display)] text-lg font-semibold">Telemetry Audit Trail (telemetry.db)</h2>
          <DataTable columns={auditCols} rows={logs} />
        </div>
      )}
    </div>
  );
}