import { ArrowRight, User, Warehouse } from "lucide-react";
import { Badge, StatusPill } from "../ui/Display";
import { formatINR, humanizeStatus } from "../../lib/format";
import type { WorkOrder, WorkOrderStatus } from "../../types";

const STAGES: { status: WorkOrderStatus; label: string; next?: WorkOrderStatus }[] = [
  { status: "pending", label: "Pending Intake", next: "in_progress" },
  { status: "in_progress", label: "In Progress", next: "quality_check" },
  { status: "waiting_parts", label: "Waiting Parts", next: "in_progress" },
  { status: "quality_check", label: "Quality Check", next: "completed" },
  { status: "completed", label: "Ready / Completed", next: "delivered" },
];

export function WorkOrderKanban({
  orders,
  canTransition,
  onSelect,
  onAdvance,
}: {
  orders: WorkOrder[];
  canTransition: boolean;
  onSelect: (order: WorkOrder) => void;
  onAdvance: (order: WorkOrder, next: WorkOrderStatus) => void;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
      {STAGES.map((stage) => {
        const colOrders = orders.filter((o) => o.status === stage.status);
        return (
          <div key={stage.status} className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-elevated)]/60 p-3 flex flex-col min-h-[260px]">
            <div className="flex items-center justify-between px-1 mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {stage.label}
              </span>
              <span className="rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--text-muted)]">
                {colOrders.length}
              </span>
            </div>
            <div className="space-y-2.5 flex-1">
              {colOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-color)] py-8 text-center text-xs text-[var(--text-muted)]">
                  Empty stage
                </div>
              ) : (
                colOrders.map((o) => (
                  <div
                    key={o.id}
                    onClick={() => onSelect(o)}
                    className="surface-card p-3 space-y-2 cursor-pointer hover:border-[var(--accent)] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[var(--accent)]">{o.order_number}</span>
                      <StatusPill status={o.priority} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">{o.registration_number}</p>
                      <p className="text-xs text-[var(--text-muted)] truncate">{o.vehicle_label}</p>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{o.complaint}</p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                      {o.mechanic_name && (
                        <span className="inline-flex items-center gap-1"><User className="h-3 w-3" /> {o.mechanic_name.split(" ")[0]}</span>
                      )}
                      {o.bay_code && (
                        <span className="inline-flex items-center gap-1"><Warehouse className="h-3 w-3" /> {o.bay_code}</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
                      <span className="text-xs font-semibold tabular-nums">{formatINR(o.estimated_total)}</span>
                      {canTransition && stage.next ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAdvance(o, stage.next!);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer"
                        >
                          {humanizeStatus(stage.next)} <ArrowRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <Badge variant="neutral">View</Badge>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
