import { useState } from "react";
import { ArrowRight, GripVertical, User, Warehouse } from "lucide-react";
import { Badge, StatusPill } from "../ui/Display";
import { LicensePlate } from "../ui/LicensePlate";
import { TiltCard3D } from "../ui/TiltCard3D";
import { cn, formatINR, humanizeStatus } from "../../lib/format";
import type { WorkOrder, WorkOrderStatus } from "../../types";

export const ALLOWED_TRANSITIONS: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  pending: ["in_progress", "waiting_parts", "cancelled"],
  in_progress: ["waiting_parts", "quality_check", "completed", "cancelled"],
  waiting_parts: ["in_progress", "cancelled"],
  quality_check: ["in_progress", "completed"],
  completed: ["delivered", "in_progress"],
  delivered: [],
  cancelled: [],
};

const STAGES: { status: WorkOrderStatus; label: string; accent: string; next?: WorkOrderStatus }[] = [
  { status: "pending", label: "Pending Intake", accent: "border-t-slate-400", next: "in_progress" },
  { status: "in_progress", label: "In Progress", accent: "border-t-[#d92646]", next: "quality_check" },
  { status: "waiting_parts", label: "Waiting Parts", accent: "border-t-amber-500", next: "in_progress" },
  { status: "quality_check", label: "Quality Check", accent: "border-t-sky-500", next: "completed" },
  { status: "completed", label: "Ready / Completed", accent: "border-t-emerald-500", next: "delivered" },
];

export function WorkOrderKanban({
  orders, loading, canTransition, onSelect, onAdvance,
}: {
  orders: WorkOrder[];
  loading?: boolean;
  canTransition: boolean;
  onSelect: (order: WorkOrder) => void;
  onAdvance: (order: WorkOrder, next: WorkOrderStatus) => void;
}) {
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [hoverStage, setHoverStage] = useState<WorkOrderStatus | null>(null);

  const draggingOrder = draggingId !== null ? orders.find((o) => o.id === draggingId) : undefined;

  if (loading) {
    return (
      <div className="flex overflow-x-auto gap-3.5 pb-2 2xl:grid 2xl:grid-cols-5" aria-busy="true">
        {STAGES.map((stage) => (
          <div key={stage.status} className={`min-w-[264px] shrink-0 2xl:min-w-0 rounded-2xl border border-[var(--border-color)] border-t-[3px] ${stage.accent} bg-[var(--bg-elevated)]/65 p-3 space-y-2.5 min-h-[280px]`}>
            <div className="flex items-center justify-between px-1 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">{stage.label}</span>
              <span className="h-5 w-7 rounded-full bg-[var(--bg-subtle)] animate-pulse" />
            </div>
            <div className="h-32 rounded-2xl bg-[var(--bg-subtle)] animate-pulse" />
            <div className="h-28 rounded-2xl bg-[var(--bg-subtle)]/70 animate-pulse" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex overflow-x-auto gap-3.5 pb-2 snap-x scrollbar-thin 2xl:grid 2xl:grid-cols-5 2xl:overflow-visible">
      {STAGES.map((stage) => {
        const colOrders = orders.filter((o) => o.status === stage.status);
        const canDropHere = Boolean(
          canTransition &&
          draggingOrder &&
          draggingOrder.status !== stage.status &&
          ALLOWED_TRANSITIONS[draggingOrder.status].includes(stage.status)
        );
        const isInvalidDrop = Boolean(
          canTransition &&
          draggingOrder &&
          draggingOrder.status !== stage.status &&
          !ALLOWED_TRANSITIONS[draggingOrder.status].includes(stage.status)
        );

        return (
          <div
            key={stage.status}
            onDragOver={(e) => {
              if (!canDropHere) return;
              e.preventDefault();
              setHoverStage(stage.status);
            }}
            onDragLeave={() => {
              if (hoverStage === stage.status) setHoverStage(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setHoverStage(null);
              if (draggingOrder && canDropHere) {
                onAdvance(draggingOrder, stage.status);
              }
              setDraggingId(null);
            }}
            className={cn(
              `min-w-[264px] shrink-0 snap-start 2xl:min-w-0 rounded-2xl border border-[var(--border-color)] border-t-[3px] ${stage.accent} bg-[var(--bg-elevated)]/65 p-3 flex flex-col min-h-[280px] transition-all`,
              canDropHere && "border-dashed border-[#d92646]/55 bg-[#d92646]/[0.04]",
              hoverStage === stage.status && canDropHere && "ring-2 ring-[#d92646]/55 bg-[#d92646]/[0.09]",
              isInvalidDrop && "opacity-55"
            )}
          >
            <div className="flex items-center justify-between px-1 mb-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] whitespace-nowrap">{stage.label}</span>
              <span className="rounded-full border border-[var(--border-color)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-mono font-semibold tabular-nums text-[var(--text-primary)]">{colOrders.length}</span>
            </div>
            <div className="space-y-2.5 flex-1">
              {colOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] py-10 text-center text-xs text-[var(--text-muted)]">
                  {canDropHere ? `Drop to move to ${stage.label}` : "No vehicles in stage"}
                </div>
              ) : (
                colOrders.map((o) => (
                  <div
                    key={o.id}
                    draggable={canTransition}
                    onDragStart={(e) => {
                      setDraggingId(o.id);
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", String(o.id));
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setHoverStage(null);
                    }}
                    className={cn(draggingId === o.id && "opacity-45")}
                  >
                    <TiltCard3D maxTilt={4} className="rounded-2xl">
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelect(o)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onSelect(o);
                          }
                        }}
                        className="surface-card p-3 space-y-2.5 cursor-pointer hover:border-[var(--accent)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-[var(--accent)] whitespace-nowrap">
                            {canTransition && <GripVertical className="h-3 w-3 text-[var(--text-muted)] cursor-grab" />}
                            {o.order_number}
                          </span>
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
                          {o.has_invoice && <Badge variant="success" className="text-[10px] py-0 px-1.5">Invoiced</Badge>}
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-color)]">
                          <span className="text-xs font-bold tabular-nums">{formatINR(o.estimated_total)}</span>
                          {canTransition && stage.next ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); onAdvance(o, stage.next!); }}
                              className="inline-flex items-center gap-1 rounded-md bg-[var(--accent-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-white transition-colors cursor-pointer"
                            >
                              {humanizeStatus(stage.next)} <ArrowRight className="h-3 w-3" />
                            </button>
                          ) : (
                            <Badge variant="neutral">View</Badge>
                          )}
                        </div>
                      </div>
                    </TiltCard3D>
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