from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_fleet_db, get_telemetry_db, get_workshop_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.models.service_bay import ServiceBay
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.work_order import WorkOrder, WorkOrderStatus
from app.schemas.service import ServiceBayCreate, ServiceBayRead, ServiceBayUpdate
from app.services.audit import log_action

router = APIRouter(prefix="/bays", tags=["Service Bays"])


@router.get("", response_model=list[ServiceBayRead])
def list_bays(workshop_db: Session = Depends(get_workshop_db), fleet_db: Session = Depends(get_fleet_db), _user: User = Depends(get_current_user)) -> list[ServiceBayRead]:
    bays = workshop_db.scalars(select(ServiceBay).order_by(ServiceBay.code)).all()
    active_orders = workshop_db.scalars(
        select(WorkOrder).where(WorkOrder.bay_id.is_not(None), WorkOrder.status.in_([WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.QUALITY_CHECK]))
    ).all()
    active_by_bay = {o.bay_id: o for o in active_orders}
    vids = list({o.vehicle_id for o in active_orders})
    veh_map = {v.id: v.registration_number for v in (fleet_db.scalars(select(Vehicle).where(Vehicle.id.in_(vids))).all() if vids else [])}
    result: list[ServiceBayRead] = []
    for bay in bays:
        item = ServiceBayRead.model_validate(bay)
        order = active_by_bay.get(bay.id)
        if order:
            item.active_order_number = order.order_number
            item.active_vehicle_plate = veh_map.get(order.vehicle_id)
        result.append(item)
    return result


@router.post("", response_model=ServiceBayRead, status_code=status.HTTP_201_CREATED)
def create_bay(payload: ServiceBayCreate, workshop_db: Session = Depends(get_workshop_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN))) -> ServiceBayRead:
    code = payload.code.strip().upper()
    if workshop_db.scalar(select(ServiceBay.id).where(ServiceBay.code == code)):
        raise ConflictError(f"Bay code {code} already exists.")
    bay = ServiceBay(**payload.model_dump(exclude={"code"}), code=code)
    workshop_db.add(bay)
    workshop_db.commit()
    workshop_db.refresh(bay)
    log_action(telemetry_db, action="bay.create", entity_type="service_bay", entity_id=bay.id, summary=f"Added workshop bay {bay.code}", actor=actor)
    return ServiceBayRead.model_validate(bay)


@router.patch("/{bay_id}", response_model=ServiceBayRead)
def update_bay(bay_id: int, payload: ServiceBayUpdate, workshop_db: Session = Depends(get_workshop_db), fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> ServiceBayRead:
    bay = workshop_db.get(ServiceBay, bay_id)
    if not bay:
        raise NotFoundError("Service bay not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(bay, field, value)
    workshop_db.commit()
    workshop_db.refresh(bay)
    log_action(telemetry_db, action="bay.update", entity_type="service_bay", entity_id=bay.id, summary=f"Updated bay {bay.code} status to {bay.status.value}", actor=actor)
    item = ServiceBayRead.model_validate(bay)
    active_order = workshop_db.scalar(
        select(WorkOrder).where(
            WorkOrder.bay_id == bay.id,
            WorkOrder.status.in_([WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.QUALITY_CHECK]),
        )
    )
    if active_order:
        item.active_order_number = active_order.order_number
        veh = fleet_db.get(Vehicle, active_order.vehicle_id)
        item.active_vehicle_plate = veh.registration_number if veh else None
    return item
