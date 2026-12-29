import { ArrowRight, User, Warehouse } from "lucide-react";
import { Badge, StatusPill } from "../ui/Display";
import { LicensePlate } from "../ui/LicensePlate";
import { TiltCard3D } from "../ui/TiltCard3D";
import { formatINR, humanizeStatus } from "../../lib/format";
import type { WorkOrder, WorkOrderStatus } from "../../types";

const STAGES: { status: WorkOrderStatus; label: string; accent: string; next?: WorkOrderStatus }[] = [
  { status: "pending", label: "Pending Intake", accent: "border-t-slate-400", next: "in_progress" },
  { status: "in_progress", label: "In Progress", accent: "border-t-orange-500", next: "quality_check" },
  { status: "waiting_parts", label: "Waiting Parts", accent: "border-t-amber-500", next: "in_progress" },
  { status: "quality_check", label: "Quality Check", accent: "border-t-sky-500", next: "completed" },
  { status: "completed", label: "Ready / Completed", accent: "border-t-emerald-500", next: "delivered" },
];

export function WorkOrderKanban({
  orders, canTransition, onSelect, onAdvance,
}: {
  orders: WorkOrder[];
  canTransition: boolean;
  onSelect: (order: WorkOrder) => void;
  onAdvance: (order: WorkOrder, next: WorkOrderStatus) => void;
}) {
  return (
    <div className="flex overflow-x-auto gap-3.5 pb-2 snap-x scrollbar-thin 2xl:grid 2xl:grid-cols-5 2xl:overflow-visible">
      {STAGES.map((stage) => {
        const colOrders = orders.filter((o) => o.status === stage.status);
        return (
          <div key={stage.status} className={`min-w-[264px] shrink-0 snap-start 2xl:min-w-0 rounded-2xl border border-[var(--border-color)] border-t-[3px] ${stage.accent} bg-[var(--bg-elevated)]/65 p-3 flex flex-col min-h-[280px]`}>
            <div className="flex items-center justify-between px-1 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] whitespace-nowrap">{stage.label}</span>
              <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums text-[var(--text-primary)]">{colOrders.length}</span>
            </div>
            <div className="space-y-2.5 flex-1">
              {colOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] py-10 text-center text-xs text-[var(--text-muted)]">No vehicles in stage</div>
              ) : (
                colOrders.map((o) => (
                  <TiltCard3D key={o.id} maxTilt={5} className="rounded-2xl"><div onClick={() => onSelect(o)} className="surface-card p-3 space-y-2.5 cursor-pointer hover:border-[var(--accent)] transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[var(--accent)] whitespace-nowrap">{o.order_number}</span>
                      <StatusPill status={o.priority} />
                    </div>
                    <div className="space-y-1.5">
                      <LicensePlate plate={o.registration_number} size="xs" />
                      <p className="text-xs font-medium text-[var(--text-primary)] truncate">{o.vehicle_label}</p>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-snug">{o.complaint}</p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                      {o.mechanic_name && <span className="inline-flex items-center gap-1"><User className="h-3 w-3" /> {o.mechanic_name.split(" ")[0]}</span>}
                      {o.bay_code && <span className="inline-flex items-center gap-1 font-mono"><Warehouse className="h-3 w-3" /> {o.bay_code}</span>}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
                      <span className="text-xs font-bold tabular-nums">{formatINR(o.estimated_total)}</span>
                      {canTransition && stage.next ? (
                        <button type="button" onClick={(e) => { e.stopPropagation(); onAdvance(o, stage.next!); }} className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer">
                          {humanizeStatus(stage.next)} <ArrowRight className="h-3 w-3" />
                        </button>
                      ) : <Badge variant="neutral">View</Badge>}
                    </div>
                  </div></TiltCard3D>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
