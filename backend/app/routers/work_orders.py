from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import (
    get_billing_db, get_fleet_db, get_identity_db, get_telemetry_db, get_workshop_db,
)
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import BusinessRuleError, ForbiddenError, NotFoundError
from app.models.customer import Customer
from app.models.invoice import Invoice
from app.models.part import Part
from app.models.service_bay import ServiceBay
from app.models.service_catalog import ServiceCatalogItem
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.work_order import WorkOrder, WorkOrderItem, WorkOrderItemType, WorkOrderPriority, WorkOrderStatus
from app.schemas.work_order import WorkOrderCreate, WorkOrderItemCreate, WorkOrderRead, WorkOrderStatusUpdate, WorkOrderUpdate
from app.services.audit import log_action
from app.services.export_service import build_csv
from app.services.inventory_service import consume_part, restock_part
from app.services.work_order_service import generate_order_number, recalculate_order_total, sync_bay_and_vehicle_status, validate_status_transition

router = APIRouter(prefix="/work-orders", tags=["Work Orders"])


def _load_order(workshop_db: Session, order_id: int) -> WorkOrder:
    order = workshop_db.scalar(
        select(WorkOrder).options(joinedload(WorkOrder.bay), joinedload(WorkOrder.items)).where(WorkOrder.id == order_id)
    )
    if not order:
        raise NotFoundError("Work order not found.")
    return order


def _serialize_orders(orders: list[WorkOrder], identity_db: Session, fleet_db: Session, billing_db: Session) -> list[WorkOrderRead]:
    if not orders:
        return []
    cids = list({o.customer_id for o in orders})
    mids = list({o.mechanic_id for o in orders if o.mechanic_id is not None})
    vids = list({o.vehicle_id for o in orders})
    oids = [o.id for o in orders]
    cust_map = {c.id: c.full_name for c in identity_db.scalars(select(Customer).where(Customer.id.in_(cids))).all()}
    mech_map = {m.id: m.full_name for m in (identity_db.scalars(select(User).where(User.id.in_(mids))).all() if mids else [])}
    veh_map = {v.id: v for v in fleet_db.scalars(select(Vehicle).where(Vehicle.id.in_(vids))).all()}
    invoice_map = {
        inv.work_order_id: inv.id
        for inv in billing_db.scalars(select(Invoice).where(Invoice.work_order_id.in_(oids))).all()
    }
    out: list[WorkOrderRead] = []
    for o in orders:
        d = WorkOrderRead.model_validate(o)
        d.customer_name = cust_map.get(o.customer_id)
        d.mechanic_name = mech_map.get(o.mechanic_id) if o.mechanic_id else None
        veh = veh_map.get(o.vehicle_id)
        if veh:
            d.vehicle_label = f"{veh.year} {veh.make} {veh.model}"
            d.registration_number = veh.registration_number
        d.bay_code = o.bay.code if o.bay else None
        d.invoice_id = invoice_map.get(o.id)
        d.has_invoice = d.invoice_id is not None
        out.append(d)
    return out


@router.get("/export/csv")
def export_work_orders_csv(
    workshop_db: Session = Depends(get_workshop_db), identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db), _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> Response:
    orders = workshop_db.scalars(select(WorkOrder).order_by(WorkOrder.id.desc())).all()
    cust_map = {c.id: c.full_name for c in identity_db.scalars(select(Customer)).all()}
    user_map = {u.id: u.full_name for u in identity_db.scalars(select(User)).all()}
    veh_map = {v.id: v.registration_number for v in fleet_db.scalars(select(Vehicle)).all()}
    csv_text = build_csv(
        ["Order Number", "Status", "Priority", "Plate", "Customer", "Mechanic", "Estimated Total (INR)", "Promised Date"],
        [[o.order_number, o.status.value, o.priority.value, veh_map.get(o.vehicle_id, ""), cust_map.get(o.customer_id, ""), user_map.get(o.mechanic_id, "") if o.mechanic_id else "", o.estimated_total, o.promised_date] for o in orders],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=work_orders.csv"})


@router.get("", response_model=list[WorkOrderRead])
def list_work_orders(
    order_status: WorkOrderStatus | None = Query(default=None, alias="status"),
    priority: WorkOrderPriority | None = Query(default=None),
    mechanic_id: int | None = Query(default=None), vehicle_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    workshop_db: Session = Depends(get_workshop_db), identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db), billing_db: Session = Depends(get_billing_db),
    current_user: User = Depends(get_current_user),
) -> list[WorkOrderRead]:
    stmt = select(WorkOrder).options(joinedload(WorkOrder.bay), joinedload(WorkOrder.items))
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return []
        stmt = stmt.where(WorkOrder.customer_id == cust.id)
    if order_status:
        stmt = stmt.where(WorkOrder.status == order_status)
    if priority:
        stmt = stmt.where(WorkOrder.priority == priority)
    if mechanic_id:
        stmt = stmt.where(WorkOrder.mechanic_id == mechanic_id)
    if vehicle_id:
        stmt = stmt.where(WorkOrder.vehicle_id == vehicle_id)
    if search and search.strip():
        p = f"%{search.strip()}%"
        matching_cust_ids = list(
            identity_db.scalars(select(Customer.id).where(Customer.full_name.ilike(p))).all()
        )
        matching_veh_ids = list(
            fleet_db.scalars(
                select(Vehicle.id).where(
                    or_(Vehicle.registration_number.ilike(p), Vehicle.make.ilike(p), Vehicle.model.ilike(p))
                )
            ).all()
        )
        clauses = [WorkOrder.order_number.ilike(p), WorkOrder.complaint.ilike(p)]
        if matching_cust_ids:
            clauses.append(WorkOrder.customer_id.in_(matching_cust_ids))
        if matching_veh_ids:
            clauses.append(WorkOrder.vehicle_id.in_(matching_veh_ids))
        stmt = stmt.where(or_(*clauses))
    rows = workshop_db.scalars(stmt.order_by(WorkOrder.created_at.desc())).unique().all()
    return _serialize_orders(rows, identity_db, fleet_db, billing_db)


@router.get("/{order_id}", response_model=WorkOrderRead)
def get_work_order(
    order_id: int, workshop_db: Session = Depends(get_workshop_db), identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db), billing_db: Session = Depends(get_billing_db),
    current_user: User = Depends(get_current_user),
) -> WorkOrderRead:
    order = _load_order(workshop_db, order_id)
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.get(Customer, order.customer_id)
        if not cust or cust.user_id != current_user.id:
            raise ForbiddenError("You can only view your own service orders.")
    return _serialize_orders([order], identity_db, fleet_db, billing_db)[0]


@router.post("", response_model=WorkOrderRead, status_code=status.HTTP_201_CREATED)
def create_work_order(
    payload: WorkOrderCreate, workshop_db: Session = Depends(get_workshop_db), identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db), billing_db: Session = Depends(get_billing_db),
    telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> WorkOrderRead:
    vehicle = fleet_db.get(Vehicle, payload.vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    if vehicle.customer_id != payload.customer_id:
        raise BusinessRuleError("Selected vehicle does not belong to this customer.")
    if payload.mechanic_id and not identity_db.get(User, payload.mechanic_id):
        raise NotFoundError("Assigned mechanic not found.")
    if payload.bay_id and not workshop_db.get(ServiceBay, payload.bay_id):
        raise NotFoundError("Selected service bay not found.")
    odo = payload.odometer_in_km if payload.odometer_in_km is not None else vehicle.odometer_km
    if odo > vehicle.odometer_km:
        vehicle.odometer_km = odo
    order = WorkOrder(
        order_number=generate_order_number(workshop_db), customer_id=payload.customer_id, vehicle_id=payload.vehicle_id,
        mechanic_id=payload.mechanic_id, bay_id=payload.bay_id, priority=payload.priority, odometer_in_km=odo,
        complaint=payload.complaint.strip(), diagnosis=payload.diagnosis, internal_notes=payload.internal_notes, promised_date=payload.promised_date,
    )
    workshop_db.add(order)
    workshop_db.flush()
    sync_bay_and_vehicle_status(workshop_db, fleet_db, order)
    workshop_db.commit()
    fleet_db.commit()
    log_action(telemetry_db, action="work_order.create", entity_type="work_order", entity_id=order.order_number, summary=f"Opened job card {order.order_number} for {vehicle.registration_number}", actor=actor)
    return _serialize_orders([_load_order(workshop_db, order.id)], identity_db, fleet_db, billing_db)[0]


@router.patch("/{order_id}", response_model=WorkOrderRead)
def update_work_order(
    order_id: int, payload: WorkOrderUpdate, workshop_db: Session = Depends(get_workshop_db),
    identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    billing_db: Session = Depends(get_billing_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC)),
) -> WorkOrderRead:
    order = _load_order(workshop_db, order_id)
    previous_bay_id = order.bay_id
    updates = payload.model_dump(exclude_unset=True)
    if "mechanic_id" in updates and updates["mechanic_id"] is not None and not identity_db.get(User, updates["mechanic_id"]):
        raise NotFoundError("Assigned mechanic not found.")
    if "bay_id" in updates and updates["bay_id"] is not None and not workshop_db.get(ServiceBay, updates["bay_id"]):
        raise NotFoundError("Selected service bay not found.")
    for field, value in updates.items():
        setattr(order, field, value)
    workshop_db.flush()
    sync_bay_and_vehicle_status(workshop_db, fleet_db, order, previous_bay_id=previous_bay_id)
    workshop_db.commit()
    fleet_db.commit()
    log_action(telemetry_db, action="work_order.update", entity_type="work_order", entity_id=order.order_number, summary=f"Updated job card {order.order_number}", actor=actor)
    return _serialize_orders([_load_order(workshop_db, order.id)], identity_db, fleet_db, billing_db)[0]


@router.patch("/{order_id}/status", response_model=WorkOrderRead)
def transition_status(
    order_id: int, payload: WorkOrderStatusUpdate, workshop_db: Session = Depends(get_workshop_db),
    identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    billing_db: Session = Depends(get_billing_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC)),
) -> WorkOrderRead:
    order = _load_order(workshop_db, order_id)
    validate_status_transition(order.status, payload.status)
    previous = order.status
    order.status = payload.status
    if payload.diagnosis is not None:
        order.diagnosis = payload.diagnosis
    now = datetime.now(timezone.utc)
    if payload.status == WorkOrderStatus.IN_PROGRESS and not order.started_at:
        order.started_at = now
    if payload.status in {WorkOrderStatus.COMPLETED, WorkOrderStatus.DELIVERED} and not order.completed_at:
        order.completed_at = now
    sync_bay_and_vehicle_status(workshop_db, fleet_db, order)
    workshop_db.commit()
    fleet_db.commit()
    log_action(telemetry_db, action="work_order.status", entity_type="work_order", entity_id=order.order_number, summary=f"Moved {order.order_number}: {previous.value} -> {payload.status.value}", actor=actor)
    return _serialize_orders([_load_order(workshop_db, order.id)], identity_db, fleet_db, billing_db)[0]


@router.post("/{order_id}/items", response_model=WorkOrderRead, status_code=status.HTTP_201_CREATED)
def add_order_item(
    order_id: int, payload: WorkOrderItemCreate, workshop_db: Session = Depends(get_workshop_db),
    identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    billing_db: Session = Depends(get_billing_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC)),
) -> WorkOrderRead:
    order = _load_order(workshop_db, order_id)
    if order.status in {WorkOrderStatus.DELIVERED, WorkOrderStatus.CANCELLED}:
        raise BusinessRuleError("Cannot add line items to a closed work order.")
    if billing_db.scalar(select(Invoice.id).where(Invoice.work_order_id == order.id)):
        raise BusinessRuleError("Cannot modify line items after an invoice has been generated.")
    description, unit_price = payload.description, payload.unit_price
    if payload.item_type == WorkOrderItemType.SERVICE and payload.service_id:
        svc = workshop_db.get(ServiceCatalogItem, payload.service_id)
        if not svc:
            raise NotFoundError("Service catalog item not found.")
        description = description or svc.name
        unit_price = unit_price if unit_price is not None else svc.base_price
    elif payload.item_type == WorkOrderItemType.PART and payload.part_id:
        part = workshop_db.get(Part, payload.part_id)
        if not part:
            raise NotFoundError("Spare part not found.")
        consume_part(workshop_db, part, payload.quantity)
        description = description or part.name
        unit_price = unit_price if unit_price is not None else part.unit_price
    if not description or unit_price is None:
        raise BusinessRuleError("Provide either a catalog/part reference or explicit description and unit_price.")
    item = WorkOrderItem(work_order_id=order.id, item_type=payload.item_type, service_id=payload.service_id, part_id=payload.part_id, description=description, quantity=payload.quantity, unit_price=unit_price, line_total=round(payload.quantity * unit_price, 2))
    workshop_db.add(item)
    workshop_db.flush()
    workshop_db.refresh(order)
    recalculate_order_total(order)
    workshop_db.commit()
    log_action(telemetry_db, action="work_order.item_add", entity_type="work_order", entity_id=order.order_number, summary=f"Added {description} (x{payload.quantity}) to {order.order_number}", actor=actor)
    return _serialize_orders([_load_order(workshop_db, order.id)], identity_db, fleet_db, billing_db)[0]


@router.delete("/{order_id}/items/{item_id}", response_model=WorkOrderRead)
def remove_order_item(
    order_id: int, item_id: int, workshop_db: Session = Depends(get_workshop_db),
    identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    billing_db: Session = Depends(get_billing_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> WorkOrderRead:
    order = _load_order(workshop_db, order_id)
    if billing_db.scalar(select(Invoice.id).where(Invoice.work_order_id == order.id)):
        raise BusinessRuleError("Cannot remove line items after an invoice has been generated.")
    item = next((i for i in order.items if i.id == item_id), None)
    if not item:
        raise NotFoundError("Line item not found on this work order.")
    if item.item_type == WorkOrderItemType.PART and item.part_id:
        part = workshop_db.get(Part, item.part_id)
        if part:
            restock_part(workshop_db, part, item.quantity)
    removed_desc = item.description
    workshop_db.delete(item)
    workshop_db.flush()
    workshop_db.refresh(order)
    recalculate_order_total(order)
    workshop_db.commit()
    log_action(telemetry_db, action="work_order.item_remove", entity_type="work_order", entity_id=order.order_number, summary=f"Removed {removed_desc} from {order.order_number}", actor=actor)
    return _serialize_orders([_load_order(workshop_db, order.id)], identity_db, fleet_db, billing_db)[0]
