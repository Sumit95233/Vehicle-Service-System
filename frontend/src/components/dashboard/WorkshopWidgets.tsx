import { Link } from "react-router-dom";
import { ArrowRight, Wrench, Clock } from "lucide-react";
import { Card, StatusPill } from "../ui/Display";
import { LicensePlate } from "../ui/LicensePlate";
import { formatINR, humanizeStatus } from "../../lib/format";
import type { ServiceBay, WorkOrder } from "../../types";

const BAY_BAR: Record<string, string> = {
  available: "border-l-emerald-500",
  occupied: "border-l-[#d92646]",
  maintenance: "border-l-amber-500",
};

export function BayStatusWidget({ bays }: { bays: ServiceBay[] }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-[var(--font-display)] text-base font-semibold">Workshop Floor Bays</h2>
          <p className="text-xs text-[var(--text-muted)]">Live bay allocation &amp; vehicles on lifts</p>
        </div>
        <Link to="/services" className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1">Manage <ArrowRight className="h-3 w-3" /></Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {bays.map((bay) => (
          <div key={bay.id} className={`rounded-xl border border-[var(--border-color)] border-l-[3px] ${BAY_BAR[bay.status] || "border-l-slate-500"} bg-[var(--bg-elevated)]/90 p-3.5 hover:border-[var(--border-strong)] transition-all`}>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-wider text-[var(--text-primary)] whitespace-nowrap">{bay.status === "occupied" && <span className="h-1.5 w-1.5 rounded-full bg-[#d92646] shadow-[0_0_8px_#d92646]" />}{bay.code}</span>
              <StatusPill status={bay.status} />
            </div>
            <p className="mt-2 text-sm font-semibold text-[var(--text-primary)] truncate">{bay.name}</p>
            <div className="mt-2 min-h-[24px] flex items-center">
              {bay.active_vehicle_plate ? <LicensePlate plate={bay.active_vehicle_plate} size="xs" /> : (
                <p className="text-xs text-[var(--text-muted)] flex items-center gap-1"><Wrench className="h-3 w-3" /> {humanizeStatus(bay.bay_type)} bay</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function RecentOrdersWidget({ orders }: { orders: WorkOrder[] }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-[var(--font-display)] text-base font-semibold">Recent Job Cards</h2>
          <p className="text-xs text-[var(--text-muted)]">Latest vehicles moving through service</p>
        </div>
        <Link to="/work-orders" className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1">Open Kanban <ArrowRight className="h-3 w-3" /></Link>
      </div>
      <div className="space-y-2.5">
        {orders.slice(0, 6).map((order) => (
          <Link key={order.id} to="/work-orders" className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)]/80 px-3.5 py-2.5 hover:border-[var(--accent)]/60 transition-all">
            <div className="flex-1 min-w-0 overflow-hidden space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-[var(--accent)] whitespace-nowrap">{order.order_number}</span>
                <LicensePlate plate={order.registration_number} size="xs" />
              </div>
              <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 min-w-0"><Clock className="h-3 w-3 shrink-0" /><span className="truncate">{order.customer_name} · {order.complaint}</span></p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline text-xs font-semibold tabular-nums text-[var(--text-primary)]">{formatINR(order.estimated_total)}</span>
              <StatusPill status={order.status} />
            </div>
          </Link>
        ))}
      </div>
    </Card>
  );
}
