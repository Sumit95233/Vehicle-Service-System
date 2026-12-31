import { Link } from "react-router-dom";
import { Database, RefreshCw, HardDrive, Activity, ArrowRight } from "lucide-react";
import { Badge, Card } from "../ui/Display";
import { Button } from "../ui/FormControls";
import type { DatabaseClusterStatus } from "../../types";

const ACCENT_BY_KEY: Record<string, string> = {
  identity: "from-white/[0.08] to-white/[0.02] border-white/[0.12] text-[var(--text-primary)]",
  fleet: "from-white/[0.08] to-white/[0.02] border-white/[0.12] text-[var(--text-primary)]",
  workshop: "from-[#d92646]/20 to-[#d92646]/5 border-[#d92646]/30 text-[#e11d48] dark:text-[#fb7185]",
  billing: "from-white/[0.08] to-white/[0.02] border-white/[0.12] text-[var(--text-primary)]",
  telemetry: "from-[#d92646]/14 to-transparent border-[#d92646]/25 text-[#e11d48] dark:text-[#fda4af]",
};

export function DatabaseClusterRibbon({ cluster }: { cluster: DatabaseClusterStatus }) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2.5">
          <span className="live-dot" />
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
            Multi-Database Cluster · {cluster.online_count}/{cluster.total_count} Online
          </p>
          <Badge variant="success">WAL Mode</Badge>
        </div>
        <Link to="/analytics" className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1">
          Inspect shards <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
        {cluster.databases.map((db) => (
          <div
            key={db.key}
            className="relative overflow-hidden rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)]/80 px-3 py-2.5 pb-3 flex items-center justify-between gap-2 hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={`h-1.5 w-1.5 rounded-full ${db.status === "online" ? "bg-emerald-400" : "bg-rose-400"}`} />
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{db.label}</p>
              </div>
              <p className="text-[10px] font-mono text-[var(--text-muted)] truncate mt-0.5">
                {db.target} · {db.total_rows} rows
              </p>
            </div>
            <span className="font-mono text-[10px] font-medium text-emerald-500 dark:text-emerald-400 shrink-0 tabular-nums">
              {db.latency_ms.toFixed(1)}ms
            </span>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] overflow-hidden rounded-b-xl bg-[var(--border-color)]">
              <div
                className="h-full bg-gradient-to-r from-[#d92646] to-emerald-400 transition-all duration-500"
                style={{ width: `${Math.max(12, Math.min(100, 100 - db.latency_ms * 8))}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function DatabaseClusterDetail({
  cluster,
  onRefresh,
  refreshing,
}: {
  cluster: DatabaseClusterStatus;
  onRefresh: () => void;
  refreshing?: boolean;
}) {
  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="live-dot" />
            <h2 className="font-[var(--font-display)] text-lg font-semibold">Dedicated Domain Databases</h2>
            <Badge variant="success">{cluster.online_count}/{cluster.total_count} Online</Badge>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {cluster.architecture} · {cluster.total_rows} total indexed rows across isolated write engines
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} /> Ping All DBs
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5 gap-3.5">
        {cluster.databases.map((db) => (
          <div
            key={db.key}
            className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-4 flex flex-col justify-between gap-3 hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl border bg-gradient-to-br ${ACCENT_BY_KEY[db.key] || ACCENT_BY_KEY.identity}`}>
                  <Database className="h-4 w-4" />
                </div>
                <Badge variant={db.status === "online" ? "success" : "danger"}>{db.journal_mode}</Badge>
              </div>
              <div>
                <p className="font-[var(--font-display)] text-sm font-semibold text-[var(--text-primary)]">{db.label}</p>
                <p className="font-mono text-[11px] text-[var(--accent)]">{db.target}</p>
                <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">{db.purpose}</p>
              </div>
            </div>

            <div className="space-y-2 pt-2.5 border-t border-[var(--border-color)]">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]"><Activity className="h-3 w-3" /> Ping</span>
                <span className="font-mono font-semibold text-emerald-500 dark:text-emerald-400 tabular-nums">{db.latency_ms.toFixed(2)} ms</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]"><HardDrive className="h-3 w-3" /> Size</span>
                <span className="font-mono text-[var(--text-secondary)] tabular-nums">{db.size_kb.toFixed(1)} KB</span>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {db.tables.map((t) => (
                  <span key={t.name} className="rounded-md border border-[var(--border-color)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-secondary)] tabular-nums">
                    {t.name}: {t.rows}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
