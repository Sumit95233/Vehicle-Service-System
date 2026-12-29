import { useCallback, useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { ShieldCheck, Fuel, TrendingUp, Database } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { formatDateTime, formatINR } from "../lib/format";
import { Badge, Card, PageHeader, StatCard } from "../components/ui/Display";
import { DataTable, type Column } from "../components/ui/DataTable";
import { LoadingSpinner } from "../components/ui/Feedback";
import { DatabaseClusterDetail } from "../components/dashboard/DatabaseClusterPanel";
import type { AuditLog, DashboardSummary, DatabaseClusterStatus } from "../types";

export function AnalyticsAuditPage() {
  const { canManage } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [cluster, setCluster] = useState<DatabaseClusterStatus | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadCluster = useCallback(async () => {
    setRefreshing(true);
    try {
      setCluster(await api.get<DatabaseClusterStatus>("/system/databases"));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const reqs: Promise<unknown>[] = [
      api.get<DashboardSummary>("/analytics/dashboard").then(setSummary),
      api.get<DatabaseClusterStatus>("/system/databases").then(setCluster),
    ];
    if (canManage) reqs.push(api.get<AuditLog[]>("/audit-logs?limit=40").then(setLogs));
    Promise.all(reqs).finally(() => setLoading(false));
  }, [canManage]);

  if (loading || !summary) return <LoadingSpinner label="Inspecting analytics & database cluster..." />;

  const auditCols: Column<AuditLog>[] = [
    { key: "time", header: "Timestamp", render: (l) => <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">{formatDateTime(l.created_at)}</span> },
    { key: "actor", header: "Actor", render: (l) => <span className="text-xs font-medium">{l.actor_email}</span> },
    { key: "action", header: "Action", render: (l) => <Badge variant="info">{l.action}</Badge> },
    { key: "summary", header: "Summary", render: (l) => <span className="text-xs text-[var(--text-secondary)]">{l.summary}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics, Multi-DB Cluster & Audit" subtitle="Monitor all five isolated domain databases, revenue drivers, technician load, and telemetry.db logs." />

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Billed Revenue" value={formatINR(summary.total_revenue)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Fleet Fuel Spend" value={formatINR(summary.fuel_spend_total)} icon={<Fuel className="h-5 w-5" />} tone="copper" />
        <StatCard label="Active Databases" value={cluster ? `${cluster.online_count}/${cluster.total_count}` : "—"} subtext="WAL concurrent engines" icon={<Database className="h-5 w-5" />} tone="success" />
        <StatCard label="Audit Events" value={logs.length} subtext="Isolated in telemetry.db" icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      {cluster && <DatabaseClusterDetail cluster={cluster} onRefresh={loadCluster} refreshing={refreshing} />}

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <h2 className="font-[var(--font-display)] text-base font-semibold mb-4">Top Services by Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.top_services} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#8b9bb4" }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={185} tick={{ fontSize: 11, fill: "#8b9bb4" }} />
                <Tooltip contentStyle={{ background: "#0e141f", border: "1px solid rgba(148,163,184,0.22)", borderRadius: 12, fontSize: 12 }} formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="revenue" name="Revenue" fill="#ec7d47" radius={[0, 6, 6, 0]} isAnimationActive={false} />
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
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#8b9bb4" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#8b9bb4" }} />
                <Tooltip contentStyle={{ background: "#0e141f", border: "1px solid rgba(148,163,184,0.22)", borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="active_orders" name="Active Orders" fill="#ec7d47" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="completed_orders" name="Completed" fill="#10b981" radius={[6, 6, 0, 0]} isAnimationActive={false} />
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
