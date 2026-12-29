import { Link } from "react-router-dom";
import { ArrowRight, Wrench } from "lucide-react";
import { Card, StatusPill } from "../ui/Display";
import { formatINR, humanizeStatus } from "../../lib/format";
import type { ServiceBay, WorkOrder } from "../../types";

export function BayStatusWidget({ bays }: { bays: ServiceBay[] }) {
  return (
    <Card>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="font-[var(--font-display)] text-base font-semibold">Workshop Bays</h2>
          <p className="text-xs text-[var(--text-muted)]">Live bay allocation and current vehicles</p>
        </div>
        <Link to="/services" className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1">
          Manage <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {bays.map((bay) => (
          <div key={bay.id} className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">{bay.code}</span>
              <StatusPill status={bay.status} />
            </div>
            <p className="mt-1.5 text-sm font-medium text-[var(--text-primary)] truncate">{bay.name}</p>
            <p className="mt-0.5 text-xs text-[var(--text-muted)] flex items-center gap-1">
              <Wrench className="h-3 w-3" />
              {bay.active_vehicle_plate ? `${bay.active_vehicle_plate} (${bay.active_order_number})` : humanizeStatus(bay.bay_type)}
            </p>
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
          <p className="text-xs text-[var(--text-muted)]">Latest vehicles in service workflow</p>
        </div>
        <Link to="/work-orders" className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1">
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <div className="space-y-2.5">
        {orders.slice(0, 6).map((order) => (
          <Link
            key={order.id}
            to={`/work-orders`}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3.5 py-2.5 hover:border-[var(--border-strong)] transition-colors"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--accent)]">{order.order_number}</span>
                <span className="text-xs font-medium text-[var(--text-primary)]">{order.registration_number}</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">
                {order.customer_name} · {order.complaint}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="hidden sm:inline text-xs font-medium tabular-nums text-[var(--text-secondary)]">
                {formatINR(order.estimated_total)}
              </span>
              <StatusPill status={order.status} />
            </div>
          </Link>
        ))}
      </div>
    </Card>
  );
}
