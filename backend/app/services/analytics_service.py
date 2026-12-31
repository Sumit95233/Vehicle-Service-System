from collections import defaultdict
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.customer import Customer
from app.models.fuel_log import FuelLog
from app.models.invoice import Invoice, InvoiceStatus
from app.models.maintenance import ReminderStatus, ServiceReminder
from app.models.part import Part
from app.models.service_bay import BayStatus, ServiceBay
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.work_order import WorkOrder, WorkOrderItem, WorkOrderItemType, WorkOrderStatus
from app.schemas.analytics import (
    DashboardSummary,
    MechanicLoadPoint,
    MonthlyRevenuePoint,
    StatusCountPoint,
    TopServicePoint,
)
from app.services.work_order_service import ACTIVE_ORDER_STATUSES


def _month_key(d: date) -> str:
    return d.strftime("%Y-%m")


def _month_label(key: str) -> str:
    year, month = key.split("-")
    names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    return f"{names[int(month) - 1]} {year[2:]}"


def _last_n_month_keys(n: int = 6) -> list[str]:
    today = date.today()
    keys: list[str] = []
    year, month = today.year, today.month
    for _ in range(n):
        keys.append(f"{year:04d}-{month:02d}")
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    return list(reversed(keys))


def build_dashboard_summary(
    identity_db: Session,
    fleet_db: Session,
    workshop_db: Session,
    billing_db: Session,
    customer_id: int | None = None,
) -> DashboardSummary:
    if customer_id is not None:
        vehicle_ids = list(
            fleet_db.scalars(select(Vehicle.id).where(Vehicle.customer_id == customer_id)).all()
        )
        total_customers = 1 if customer_id > 0 else 0
        total_vehicles = len(vehicle_ids)
        if vehicle_ids:
            overdue_reminders = fleet_db.scalar(
                select(func.count(ServiceReminder.id)).where(
                    ServiceReminder.vehicle_id.in_(vehicle_ids),
                    ServiceReminder.status.in_([ReminderStatus.DUE, ReminderStatus.OVERDUE]),
                )
            ) or 0
            fuel_spend_total = round(
                fleet_db.scalar(
                    select(func.coalesce(func.sum(FuelLog.total_cost), 0.0)).where(
                        FuelLog.vehicle_id.in_(vehicle_ids)
                    )
                ) or 0.0,
                2,
            )
        else:
            overdue_reminders = 0
            fuel_spend_total = 0.0

        all_orders = workshop_db.scalars(
            select(WorkOrder).where(WorkOrder.customer_id == customer_id)
        ).all()
        order_ids = [o.id for o in all_orders]
        active_work_orders = sum(1 for o in all_orders if o.status in ACTIVE_ORDER_STATUSES)
        month_start = date.today().replace(day=1)
        completed_this_month = sum(
            1 for o in all_orders
            if o.status in {WorkOrderStatus.COMPLETED, WorkOrderStatus.DELIVERED}
            and o.completed_at is not None
            and o.completed_at.date() >= month_start
        )
        low_stock_parts = 0
        total_bays = 0
        available_bays = 0
        invoices = billing_db.scalars(
            select(Invoice).where(
                Invoice.customer_id == customer_id,
                Invoice.status != InvoiceStatus.VOID,
            )
        ).all()
        service_items = (
            workshop_db.scalars(
                select(WorkOrderItem).where(
                    WorkOrderItem.work_order_id.in_(order_ids),
                    WorkOrderItem.item_type == WorkOrderItemType.SERVICE,
                )
            ).all()
            if order_ids else []
        )
        mechanic_workload: list[MechanicLoadPoint] = []
    else:
        total_customers = identity_db.scalar(select(func.count(Customer.id))) or 0
        total_vehicles = fleet_db.scalar(select(func.count(Vehicle.id))) or 0
        overdue_reminders = fleet_db.scalar(
            select(func.count(ServiceReminder.id)).where(
                ServiceReminder.status.in_([ReminderStatus.DUE, ReminderStatus.OVERDUE])
            )
        ) or 0
        fuel_spend_total = round(
            fleet_db.scalar(select(func.coalesce(func.sum(FuelLog.total_cost), 0.0))) or 0.0,
            2,
        )

        active_work_orders = workshop_db.scalar(
            select(func.count(WorkOrder.id)).where(WorkOrder.status.in_(list(ACTIVE_ORDER_STATUSES)))
        ) or 0
        month_start = date.today().replace(day=1)
        completed_this_month = workshop_db.scalar(
            select(func.count(WorkOrder.id)).where(
                WorkOrder.status.in_([WorkOrderStatus.COMPLETED, WorkOrderStatus.DELIVERED]),
                WorkOrder.completed_at.is_not(None),
                func.date(WorkOrder.completed_at) >= month_start,
            )
        ) or 0
        low_stock_parts = workshop_db.scalar(
            select(func.count(Part.id)).where(Part.is_active.is_(True), Part.quantity_in_stock <= Part.reorder_level)
        ) or 0

        bays = workshop_db.scalars(select(ServiceBay)).all()
        total_bays = len(bays)
        available_bays = sum(1 for b in bays if b.status == BayStatus.AVAILABLE)

        invoices = billing_db.scalars(select(Invoice).where(Invoice.status != InvoiceStatus.VOID)).all()
        all_orders = workshop_db.scalars(select(WorkOrder)).all()
        service_items = workshop_db.scalars(
            select(WorkOrderItem).where(WorkOrderItem.item_type == WorkOrderItemType.SERVICE)
        ).all()
        mechanics = identity_db.scalars(
            select(User).where(User.role == UserRole.MECHANIC, User.is_active.is_(True))
        ).all()
        mechanic_workload = [
            MechanicLoadPoint(
                mechanic_id=mech.id,
                name=mech.full_name,
                active_orders=sum(1 for o in all_orders if o.mechanic_id == mech.id and o.status in ACTIVE_ORDER_STATUSES),
                completed_orders=sum(
                    1 for o in all_orders if o.mechanic_id == mech.id and o.status in {WorkOrderStatus.COMPLETED, WorkOrderStatus.DELIVERED}
                ),
            )
            for mech in mechanics
        ]

    total_revenue = round(sum(inv.total_amount for inv in invoices), 2)
    total_collected = round(sum(inv.amount_paid for inv in invoices), 2)
    outstanding_balance = round(max(total_revenue - total_collected, 0.0), 2)
    avg_ticket_value = round(total_revenue / len(invoices), 2) if invoices else 0.0

    month_keys = _last_n_month_keys(6)
    monthly_map: dict[str, dict[str, float | int]] = {
        k: {"revenue": 0.0, "collected": 0.0, "invoices": 0} for k in month_keys
    }
    for inv in invoices:
        mk = _month_key(inv.issued_date)
        if mk in monthly_map:
            monthly_map[mk]["revenue"] += inv.total_amount
            monthly_map[mk]["collected"] += inv.amount_paid
            monthly_map[mk]["invoices"] += 1

    revenue_trend = [
        MonthlyRevenuePoint(
            month=_month_label(k),
            revenue=round(float(monthly_map[k]["revenue"]), 2),
            collected=round(float(monthly_map[k]["collected"]), 2),
            invoices=int(monthly_map[k]["invoices"]),
        )
        for k in month_keys
    ]

    status_counts: dict[str, int] = defaultdict(int)
    for order in all_orders:
        status_counts[order.status.value] += 1
    order_status_breakdown = [
        StatusCountPoint(status=st.value, count=status_counts.get(st.value, 0))
        for st in WorkOrderStatus
    ]

    svc_map: dict[str, dict[str, float | int]] = defaultdict(lambda: {"count": 0, "revenue": 0.0})
    for item in service_items:
        svc_map[item.description]["count"] += 1
        svc_map[item.description]["revenue"] += item.line_total
    top_services = [
        TopServicePoint(name=name, count=int(data["count"]), revenue=round(float(data["revenue"]), 2))
        for name, data in sorted(svc_map.items(), key=lambda x: x[1]["revenue"], reverse=True)[:6]
    ]

    return DashboardSummary(
        total_customers=total_customers,
        total_vehicles=total_vehicles,
        active_work_orders=active_work_orders,
        completed_this_month=completed_this_month,
        low_stock_parts=low_stock_parts,
        overdue_reminders=overdue_reminders,
        available_bays=available_bays,
        total_bays=total_bays,
        total_revenue=total_revenue,
        outstanding_balance=outstanding_balance,
        avg_ticket_value=avg_ticket_value,
        revenue_trend=revenue_trend,
        order_status_breakdown=order_status_breakdown,
        top_services=top_services,
        mechanic_workload=mechanic_workload,
        fuel_spend_total=fuel_spend_total,
    )
