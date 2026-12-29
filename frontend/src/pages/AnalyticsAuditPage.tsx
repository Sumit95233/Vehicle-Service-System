import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { ShieldCheck, Fuel, TrendingUp } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { formatDateTime, formatINR } from "../lib/format";
import { Badge, Card, PageHeader, StatCard } from "../components/ui/Display";
import { DataTable, type Column } from "../components/ui/DataTable";
import { LoadingSpinner } from "../components/ui/Feedback";
import type { AuditLog, DashboardSummary } from "../types";

export function AnalyticsAuditPage() {
  const { canManage } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const reqs: Promise<unknown>[] = [api.get<DashboardSummary>("/analytics/dashboard").then(setSummary)];
    if (canManage) reqs.push(api.get<AuditLog[]>("/audit-logs?limit=40").then(setLogs));
    Promise.all(reqs).finally(() => setLoading(false));
  }, [canManage]);

  if (loading || !summary) return <LoadingSpinner label="Computing workshop analytics..." />;

  const auditCols: Column<AuditLog>[] = [
    { key: "time", header: "Timestamp", render: (l) => <span className="text-xs tabular-nums text-[var(--text-muted)]">{formatDateTime(l.created_at)}</span> },
    { key: "actor", header: "Actor", render: (l) => <span className="text-xs font-medium">{l.actor_email}</span> },
    { key: "action", header: "Action", render: (l) => <Badge variant="info">{l.action}</Badge> },
    { key: "summary", header: "Summary", render: (l) => <span className="text-xs text-[var(--text-secondary)]">{l.summary}</span> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Analytics & Audit Trail" subtitle="Top revenue-generating services, mechanic workload balance, and immutable activity history." />

      <div className="grid sm:grid-cols-3 gap-4">
        <StatCard label="Billed Revenue" value={formatINR(summary.total_revenue)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Fleet Fuel Spend" value={formatINR(summary.fuel_spend_total)} icon={<Fuel className="h-5 w-5" />} tone="copper" />
        <StatCard label="Audit Events Loaded" value={logs.length} icon={<ShieldCheck className="h-5 w-5" />} />
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <Card>
          <h2 className="font-[var(--font-display)] text-base font-semibold mb-4">Top Services by Revenue</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.top_services} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#94a3b8" }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip contentStyle={{ background: "#111723", border: "1px solid #2d3c56", borderRadius: 10, fontSize: 12 }} formatter={(v: number) => formatINR(v)} />
                <Bar dataKey="revenue" name="Revenue" fill="#e87a45" radius={[0, 6, 6, 0]} />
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
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#94a3b8" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#94a3b8" }} />
                <Tooltip contentStyle={{ background: "#111723", border: "1px solid #2d3c56", borderRadius: 10, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="active_orders" name="Active Orders" fill="#e87a45" radius={[6, 6, 0, 0]} />
                <Bar dataKey="completed_orders" name="Completed" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {canManage && (
        <div className="space-y-3">
          <h2 className="font-[var(--font-display)] text-lg font-semibold">Recent Audit Trail</h2>
          <DataTable columns={auditCols} rows={logs} />
        </div>
      )}
    </div>
  );
}
