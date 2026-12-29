from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_fleet_db, get_identity_db, get_telemetry_db, get_workshop_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.models.customer import Customer
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.models.work_order import WorkOrder
from app.schemas.customer import CustomerCreate, CustomerRead, CustomerUpdate, PaginatedResponse
from app.services.audit import log_action
from app.services.work_order_service import ACTIVE_ORDER_STATUSES

router = APIRouter(prefix="/customers", tags=["Customers"])


def _serialize_customers(rows: list[Customer], fleet_db: Session, workshop_db: Session) -> list[CustomerRead]:
    if not rows:
        return []
    ids = [c.id for c in rows]
    veh_counts = dict(fleet_db.execute(select(Vehicle.customer_id, func.count(Vehicle.id)).where(Vehicle.customer_id.in_(ids)).group_by(Vehicle.customer_id)).all())
    ord_counts = dict(workshop_db.execute(select(WorkOrder.customer_id, func.count(WorkOrder.id)).where(WorkOrder.customer_id.in_(ids), WorkOrder.status.in_(list(ACTIVE_ORDER_STATUSES))).group_by(WorkOrder.customer_id)).all())
    out: list[CustomerRead] = []
    for c in rows:
        d = CustomerRead.model_validate(c)
        d.vehicle_count = int(veh_counts.get(c.id, 0))
        d.open_orders = int(ord_counts.get(c.id, 0))
        out.append(d)
    return out


@router.get("", response_model=PaginatedResponse[CustomerRead])
def list_customers(
    search: str | None = Query(default=None), page: int = Query(default=1, ge=1), page_size: int = Query(default=20, ge=1, le=100),
    identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    workshop_db: Session = Depends(get_workshop_db), current_user: User = Depends(get_current_user),
) -> PaginatedResponse[CustomerRead]:
    stmt = select(Customer)
    if current_user.role == UserRole.CUSTOMER:
        stmt = stmt.where(Customer.user_id == current_user.id)
    if search:
        p = f"%{search.strip()}%"
        stmt = stmt.where(or_(Customer.full_name.ilike(p), Customer.email.ilike(p), Customer.phone.ilike(p), Customer.city.ilike(p)))
    total = identity_db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = identity_db.scalars(stmt.order_by(Customer.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return PaginatedResponse(items=_serialize_customers(rows, fleet_db, workshop_db), total=total, page=page, page_size=page_size)


@router.get("/{customer_id}", response_model=CustomerRead)
def get_customer(
    customer_id: int, identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    workshop_db: Session = Depends(get_workshop_db), current_user: User = Depends(get_current_user),
) -> CustomerRead:
    customer = identity_db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Customer not found.")
    if current_user.role == UserRole.CUSTOMER and customer.user_id != current_user.id:
        raise ForbiddenError("You can only view your own profile.")
    return _serialize_customers([customer], fleet_db, workshop_db)[0]


@router.post("", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate, identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    workshop_db: Session = Depends(get_workshop_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> CustomerRead:
    email = payload.email.lower()
    if identity_db.scalar(select(Customer.id).where(Customer.email == email)):
        raise ConflictError("Customer with this email already exists.")
    customer = Customer(**payload.model_dump(exclude={"email"}), email=email)
    identity_db.add(customer)
    identity_db.commit()
    identity_db.refresh(customer)
    log_action(telemetry_db, action="customer.create", entity_type="customer", entity_id=customer.id, summary=f"Added customer {customer.full_name}", actor=actor)
    return _serialize_customers([customer], fleet_db, workshop_db)[0]


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(
    customer_id: int, payload: CustomerUpdate, identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db), workshop_db: Session = Depends(get_workshop_db),
    telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> CustomerRead:
    customer = identity_db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Customer not found.")
    updates = payload.model_dump(exclude_unset=True)
    if updates.get("email"):
        updates["email"] = updates["email"].lower()
        if identity_db.scalar(select(Customer.id).where(Customer.email == updates["email"], Customer.id != customer.id)):
            raise ConflictError("Another customer already uses this email.")
    for field, value in updates.items():
        setattr(customer, field, value)
    identity_db.commit()
    identity_db.refresh(customer)
    log_action(telemetry_db, action="customer.update", entity_type="customer", entity_id=customer.id, summary=f"Updated customer {customer.full_name}", actor=actor)
    return _serialize_customers([customer], fleet_db, workshop_db)[0]


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(
    customer_id: int, identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    customer = identity_db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Customer not found.")
    # Cross-DB cleanup in fleet.db for vehicles owned by this customer
    for v in fleet_db.scalars(select(Vehicle).where(Vehicle.customer_id == customer.id)).all():
        fleet_db.delete(v)
    fleet_db.commit()
    name = customer.full_name
    identity_db.delete(customer)
    identity_db.commit()
    log_action(telemetry_db, action="customer.delete", entity_type="customer", entity_id=customer_id, summary=f"Deleted customer {name}", actor=actor)
