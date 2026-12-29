from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.models.service_bay import ServiceBay
from app.models.user import User, UserRole
from app.models.work_order import WorkOrder, WorkOrderStatus
from app.schemas.service import ServiceBayCreate, ServiceBayRead, ServiceBayUpdate
from app.services.audit import log_action

router = APIRouter(prefix="/bays", tags=["Service Bays"])


@router.get("", response_model=list[ServiceBayRead])
def list_bays(db: Session = Depends(get_db), _user: User = Depends(get_current_user)) -> list[ServiceBayRead]:
    bays = db.scalars(select(ServiceBay).order_by(ServiceBay.code)).all()
    active_orders = db.scalars(
        select(WorkOrder).options(joinedload(WorkOrder.vehicle)).where(
            WorkOrder.bay_id.is_not(None),
            WorkOrder.status.in_([WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.QUALITY_CHECK]),
        )
    ).all()
    active_by_bay = {o.bay_id: o for o in active_orders}
    result: list[ServiceBayRead] = []
    for bay in bays:
        item = ServiceBayRead.model_validate(bay)
        order = active_by_bay.get(bay.id)
        if order:
            item.active_order_number = order.order_number
            item.active_vehicle_plate = order.vehicle.registration_number if order.vehicle else None
        result.append(item)
    return result


@router.post("", response_model=ServiceBayRead, status_code=status.HTTP_201_CREATED)
def create_bay(payload: ServiceBayCreate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN))) -> ServiceBayRead:
    code = payload.code.strip().upper()
    if db.scalar(select(ServiceBay.id).where(ServiceBay.code == code)):
        raise ConflictError(f"Bay code {code} already exists.")
    bay = ServiceBay(**payload.model_dump(exclude={"code"}), code=code)
    db.add(bay)
    db.flush()
    log_action(db, action="bay.create", entity_type="service_bay", entity_id=bay.id, summary=f"Added workshop bay {bay.code}", actor=actor)
    db.commit()
    db.refresh(bay)
    return ServiceBayRead.model_validate(bay)


@router.patch("/{bay_id}", response_model=ServiceBayRead)
def update_bay(bay_id: int, payload: ServiceBayUpdate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> ServiceBayRead:
    bay = db.get(ServiceBay, bay_id)
    if not bay:
        raise NotFoundError("Service bay not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(bay, field, value)
    log_action(db, action="bay.update", entity_type="service_bay", entity_id=bay.id, summary=f"Updated bay {bay.code} status to {bay.status.value}", actor=actor)
    db.commit()
    db.refresh(bay)
    return ServiceBayRead.model_validate(bay)
