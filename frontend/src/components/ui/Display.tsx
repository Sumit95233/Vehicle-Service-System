import type { ReactNode } from "react";
import { cn, humanizeStatus, statusBadgeVariant } from "../../lib/format";
import { TiltCard3D } from "./TiltCard3D";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("surface-card p-5", className)}>{children}</div>;
}

export function StatCard({
  label, value, subtext, icon, tone = "neutral",
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon: ReactNode;
  tone?: "neutral" | "copper" | "success" | "warning" | "danger";
}) {
  const glowMap = {
    copper: "rgba(236, 125, 71, 0.22)",
    success: "rgba(16, 185, 129, 0.2)",
    warning: "rgba(245, 158, 11, 0.2)",
    danger: "rgba(244, 63, 94, 0.2)",
    neutral: "rgba(148, 163, 184, 0.16)",
  };
  return (
    <TiltCard3D maxTilt={6} glowColor={glowMap[tone]} className="rounded-2xl">
      <div className="surface-card p-4 h-full flex items-start justify-between gap-3 transition-colors hover:border-[var(--border-strong)]">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">{label}</p>
          <p className="mt-2 font-[var(--font-display)] text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">{value}</p>
          {subtext && <p className="mt-1 text-xs text-[var(--text-muted)] truncate">{subtext}</p>}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border",
            tone === "copper" && "border-orange-500/25 bg-orange-500/12 text-orange-400 shadow-[0_0_16px_rgba(236,125,71,0.18)]",
            tone === "success" && "border-emerald-500/25 bg-emerald-500/12 text-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.15)]",
            tone === "warning" && "border-amber-500/25 bg-amber-500/12 text-amber-400",
            tone === "danger" && "border-rose-500/25 bg-rose-500/12 text-rose-400",
            tone === "neutral" && "border-[var(--border-color)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          )}
        >
          {icon}
        </div>
      </div>
    </TiltCard3D>
  );
}

type BadgeVariant = "success" | "warning" | "danger" | "info" | "neutral" | "copper";

export function Badge({ children, variant = "neutral", className }: { children: ReactNode; variant?: BadgeVariant; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap",
        variant === "success" && "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300",
        variant === "copper" && "border-orange-500/25 bg-orange-500/10 text-orange-600 dark:text-orange-300",
        variant === "info" && "border-sky-500/25 bg-sky-500/10 text-sky-600 dark:text-sky-300",
        variant === "warning" && "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        variant === "danger" && "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-300",
        variant === "neutral" && "border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]",
        className
      )}
    >
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  return <Badge variant={statusBadgeVariant(status)}>{humanizeStatus(status)}</Badge>;
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight text-[var(--text-primary)]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-[var(--text-muted)]">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}
