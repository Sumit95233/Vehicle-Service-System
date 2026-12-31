from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import BusinessRuleError
from app.models.service_bay import BayStatus, ServiceBay
from app.models.vehicle import Vehicle, VehicleStatus
from app.models.work_order import WorkOrder, WorkOrderStatus

ALLOWED_TRANSITIONS: dict[WorkOrderStatus, set[WorkOrderStatus]] = {
    WorkOrderStatus.PENDING: {WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.WAITING_PARTS, WorkOrderStatus.CANCELLED},
    WorkOrderStatus.IN_PROGRESS: {WorkOrderStatus.WAITING_PARTS, WorkOrderStatus.QUALITY_CHECK, WorkOrderStatus.COMPLETED, WorkOrderStatus.CANCELLED},
    WorkOrderStatus.WAITING_PARTS: {WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.CANCELLED},
    WorkOrderStatus.QUALITY_CHECK: {WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.COMPLETED},
    WorkOrderStatus.COMPLETED: {WorkOrderStatus.DELIVERED, WorkOrderStatus.IN_PROGRESS},
    WorkOrderStatus.DELIVERED: set(),
    WorkOrderStatus.CANCELLED: set(),
}

ACTIVE_ORDER_STATUSES = {
    WorkOrderStatus.PENDING,
    WorkOrderStatus.IN_PROGRESS,
    WorkOrderStatus.WAITING_PARTS,
    WorkOrderStatus.QUALITY_CHECK,
}


def generate_order_number(workshop_db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"WO-{year}-"
    existing = workshop_db.scalar(select(func.count(WorkOrder.id)).where(WorkOrder.order_number.like(f"{prefix}%"))) or 0
    seq = existing + 1
    while workshop_db.scalar(select(WorkOrder.id).where(WorkOrder.order_number == f"{prefix}{seq:04d}")):
        seq += 1
    return f"{prefix}{seq:04d}"


def validate_status_transition(current: WorkOrderStatus, target: WorkOrderStatus) -> None:
    if current == target:
        return
    if target not in ALLOWED_TRANSITIONS.get(current, set()):
        raise BusinessRuleError(f"Cannot move work order from '{current.value}' to '{target.value}'.")


def recalculate_order_total(order: WorkOrder) -> float:
    total = round(sum(item.line_total for item in order.items), 2)
    order.estimated_total = total
    return total


def sync_bay_and_vehicle_status(
    workshop_db: Session,
    fleet_db: Session,
    order: WorkOrder,
    previous_bay_id: int | None = None,
) -> None:
    """Sync service bay(s) in workshop.db and vehicle status in fleet.db."""
    vehicle = fleet_db.get(Vehicle, order.vehicle_id)
    if vehicle:
        other_active = workshop_db.scalar(
            select(func.count(WorkOrder.id)).where(
                WorkOrder.vehicle_id == vehicle.id,
                WorkOrder.id != order.id,
                WorkOrder.status.in_(list(ACTIVE_ORDER_STATUSES)),
            )
        ) or 0
        if order.status in ACTIVE_ORDER_STATUSES or other_active > 0:
            vehicle.status = VehicleStatus.IN_SERVICE
        elif vehicle.status == VehicleStatus.IN_SERVICE:
            vehicle.status = VehicleStatus.ACTIVE
        fleet_db.add(vehicle)

    bay_ids_to_sync = {bid for bid in (previous_bay_id, order.bay_id) if bid is not None}
    for bid in bay_ids_to_sync:
        bay = workshop_db.get(ServiceBay, bid)
        if bay and bay.status != BayStatus.MAINTENANCE:
            other_bay_active = workshop_db.scalar(
                select(func.count(WorkOrder.id)).where(
                    WorkOrder.bay_id == bay.id,
                    WorkOrder.id != order.id,
                    WorkOrder.status.in_([WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.QUALITY_CHECK]),
                )
            ) or 0
            this_order_occupies = (
                order.bay_id == bay.id and order.status in {WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.QUALITY_CHECK}
            )
            bay.status = BayStatus.OCCUPIED if (this_order_occupies or other_bay_active > 0) else BayStatus.AVAILABLE
            workshop_db.add(bay)
