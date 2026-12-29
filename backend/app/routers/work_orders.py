from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import BusinessRuleError, ForbiddenError, NotFoundError
from app.models.customer import Customer
from app.models.part import Part
from app.models.service_bay import ServiceBay
from app.models.service_catalog import ServiceCatalogItem
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.work_order import WorkOrder, WorkOrderItem, WorkOrderItemType, WorkOrderStatus
from app.schemas.work_order import WorkOrderCreate, WorkOrderItemCreate, WorkOrderRead, WorkOrderStatusUpdate, WorkOrderUpdate
from app.services.audit import log_action
from app.services.export_service import build_csv
from app.services.inventory_service import consume_part, restock_part
from app.services.work_order_service import generate_order_number, recalculate_order_total, sync_bay_and_vehicle_status, validate_status_transition

router = APIRouter(prefix="/work-orders", tags=["Work Orders"])


def _load_order(db: Session, order_id: int) -> WorkOrder:
    order = db.scalar(
        select(WorkOrder).options(
            joinedload(WorkOrder.customer), joinedload(WorkOrder.vehicle),
            joinedload(WorkOrder.mechanic), joinedload(WorkOrder.bay),
            joinedload(WorkOrder.items), joinedload(WorkOrder.invoice),
        ).where(WorkOrder.id == order_id)
    )
    if not order:
        raise NotFoundError("Work order not found.")
    return order


def _serialize_order(order: WorkOrder) -> WorkOrderRead:
    data = WorkOrderRead.model_validate(order)
    data.customer_name = order.customer.full_name if order.customer else None
    if order.vehicle:
        data.vehicle_label = f"{order.vehicle.year} {order.vehicle.make} {order.vehicle.model}"
        data.registration_number = order.vehicle.registration_number
    data.mechanic_name = order.mechanic.full_name if order.mechanic else None
    data.bay_code = order.bay.code if order.bay else None
    data.has_invoice = order.invoice is not None
    return data


@router.get("/export/csv")
def export_work_orders_csv(db: Session = Depends(get_db), _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> Response:
    orders = db.scalars(select(WorkOrder).options(joinedload(WorkOrder.customer), joinedload(WorkOrder.vehicle), joinedload(WorkOrder.mechanic)).order_by(WorkOrder.id.desc())).all()
    csv_text = build_csv(
        ["Order Number", "Status", "Priority", "Plate", "Customer", "Mechanic", "Estimated Total (INR)", "Promised Date"],
        [[o.order_number, o.status.value, o.priority.value, o.vehicle.registration_number if o.vehicle else "", o.customer.full_name if o.customer else "", o.mechanic.full_name if o.mechanic else "", o.estimated_total, o.promised_date] for o in orders],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=work_orders.csv"})


@router.get("", response_model=list[WorkOrderRead])
def list_work_orders(
    order_status: WorkOrderStatus | None = Query(default=None, alias="status"),
    mechanic_id: int | None = Query(default=None),
    vehicle_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[WorkOrderRead]:
    stmt = select(WorkOrder).options(
        joinedload(WorkOrder.customer), joinedload(WorkOrder.vehicle),
        joinedload(WorkOrder.mechanic), joinedload(WorkOrder.bay),
        joinedload(WorkOrder.items), joinedload(WorkOrder.invoice),
    )
    if current_user.role == UserRole.CUSTOMER:
        stmt = stmt.join(Customer).where(Customer.user_id == current_user.id)
    if order_status:
        stmt = stmt.where(WorkOrder.status == order_status)
    if mechanic_id:
        stmt = stmt.where(WorkOrder.mechanic_id == mechanic_id)
    if vehicle_id:
        stmt = stmt.where(WorkOrder.vehicle_id == vehicle_id)
    if search:
        p = f"%{search.strip()}%"
        stmt = stmt.where(or_(WorkOrder.order_number.ilike(p), WorkOrder.complaint.ilike(p)))
    return [_serialize_order(o) for o in db.scalars(stmt.order_by(WorkOrder.created_at.desc())).unique().all()]


@router.get("/{order_id}", response_model=WorkOrderRead)
def get_work_order(order_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> WorkOrderRead:
    order = _load_order(db, order_id)
    if current_user.role == UserRole.CUSTOMER and (not order.customer or order.customer.user_id != current_user.id):
        raise ForbiddenError("You can only view your own service orders.")
    return _serialize_order(order)


@router.post("", response_model=WorkOrderRead, status_code=status.HTTP_201_CREATED)
def create_work_order(payload: WorkOrderCreate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> WorkOrderRead:
    vehicle = db.get(Vehicle, payload.vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    if vehicle.customer_id != payload.customer_id:
        raise BusinessRuleError("Selected vehicle does not belong to this customer.")
    if payload.mechanic_id and not db.get(User, payload.mechanic_id):
        raise NotFoundError("Assigned mechanic not found.")
    if payload.bay_id and not db.get(ServiceBay, payload.bay_id):
        raise NotFoundError("Selected service bay not found.")
    odo = payload.odometer_in_km if payload.odometer_in_km is not None else vehicle.odometer_km
    if odo > vehicle.odometer_km:
        vehicle.odometer_km = odo
    order = WorkOrder(
        order_number=generate_order_number(db), customer_id=payload.customer_id, vehicle_id=payload.vehicle_id,
        mechanic_id=payload.mechanic_id, bay_id=payload.bay_id, priority=payload.priority, odometer_in_km=odo,
        complaint=payload.complaint.strip(), diagnosis=payload.diagnosis, internal_notes=payload.internal_notes, promised_date=payload.promised_date,
    )
    db.add(order)
    db.flush()
    sync_bay_and_vehicle_status(db, order)
    log_action(db, action="work_order.create", entity_type="work_order", entity_id=order.order_number, summary=f"Opened job card {order.order_number} for {vehicle.registration_number}", actor=actor)
    db.commit()
    return _serialize_order(_load_order(db, order.id))


@router.patch("/{order_id}", response_model=WorkOrderRead)
def update_work_order(order_id: int, payload: WorkOrderUpdate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC))) -> WorkOrderRead:
    order = _load_order(db, order_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(order, field, value)
    sync_bay_and_vehicle_status(db, order)
    log_action(db, action="work_order.update", entity_type="work_order", entity_id=order.order_number, summary=f"Updated job card {order.order_number}", actor=actor)
    db.commit()
    return _serialize_order(_load_order(db, order.id))


@router.patch("/{order_id}/status", response_model=WorkOrderRead)
def transition_status(order_id: int, payload: WorkOrderStatusUpdate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC))) -> WorkOrderRead:
    order = _load_order(db, order_id)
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
    sync_bay_and_vehicle_status(db, order)
    log_action(db, action="work_order.status", entity_type="work_order", entity_id=order.order_number, summary=f"Moved {order.order_number}: {previous.value} -> {payload.status.value}", actor=actor)
    db.commit()
    return _serialize_order(_load_order(db, order.id))


@router.post("/{order_id}/items", response_model=WorkOrderRead, status_code=status.HTTP_201_CREATED)
def add_order_item(order_id: int, payload: WorkOrderItemCreate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC))) -> WorkOrderRead:
    order = _load_order(db, order_id)
    if order.status in {WorkOrderStatus.DELIVERED, WorkOrderStatus.CANCELLED}:
        raise BusinessRuleError("Cannot add line items to a closed work order.")
    description, unit_price = payload.description, payload.unit_price
    if payload.item_type == WorkOrderItemType.SERVICE and payload.service_id:
        svc = db.get(ServiceCatalogItem, payload.service_id)
        if not svc:
            raise NotFoundError("Service catalog item not found.")
        description = description or svc.name
        unit_price = unit_price if unit_price is not None else svc.base_price
    elif payload.item_type == WorkOrderItemType.PART and payload.part_id:
        part = db.get(Part, payload.part_id)
        if not part:
            raise NotFoundError("Spare part not found.")
        consume_part(db, part, payload.quantity)
        description = description or part.name
        unit_price = unit_price if unit_price is not None else part.unit_price
    if not description or unit_price is None:
        raise BusinessRuleError("Provide either a catalog/part reference or explicit description and unit_price.")
    item = WorkOrderItem(work_order_id=order.id, item_type=payload.item_type, service_id=payload.service_id, part_id=payload.part_id, description=description, quantity=payload.quantity, unit_price=unit_price, line_total=round(payload.quantity * unit_price, 2))
    db.add(item)
    db.flush()
    db.refresh(order)
    recalculate_order_total(order)
    log_action(db, action="work_order.item_add", entity_type="work_order", entity_id=order.order_number, summary=f"Added {description} (x{payload.quantity}) to {order.order_number}", actor=actor)
    db.commit()
    return _serialize_order(_load_order(db, order.id))


@router.delete("/{order_id}/items/{item_id}", response_model=WorkOrderRead)
def remove_order_item(order_id: int, item_id: int, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> WorkOrderRead:
    order = _load_order(db, order_id)
    item = next((i for i in order.items if i.id == item_id), None)
    if not item:
        raise NotFoundError("Line item not found on this work order.")
    if item.item_type == WorkOrderItemType.PART and item.part_id:
        part = db.get(Part, item.part_id)
        if part:
            restock_part(db, part, item.quantity)
    removed_desc = item.description
    db.delete(item)
    db.flush()
    db.refresh(order)
    recalculate_order_total(order)
    log_action(db, action="work_order.item_remove", entity_type="work_order", entity_id=order.order_number, summary=f"Removed {removed_desc} from {order.order_number}", actor=actor)
    db.commit()
    return _serialize_order(_load_order(db, order.id))
