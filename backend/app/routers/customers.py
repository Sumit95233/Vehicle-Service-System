from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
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


def _serialize_customer(db: Session, customer: Customer) -> CustomerRead:
    vehicle_count = db.scalar(select(func.count(Vehicle.id)).where(Vehicle.customer_id == customer.id)) or 0
    open_orders = db.scalar(
        select(func.count(WorkOrder.id)).where(
            WorkOrder.customer_id == customer.id,
            WorkOrder.status.in_(list(ACTIVE_ORDER_STATUSES)),
        )
    ) or 0
    data = CustomerRead.model_validate(customer)
    data.vehicle_count = vehicle_count
    data.open_orders = open_orders
    return data


@router.get("", response_model=PaginatedResponse[CustomerRead])
def list_customers(
    search: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PaginatedResponse[CustomerRead]:
    stmt = select(Customer)
    if current_user.role == UserRole.CUSTOMER:
        stmt = stmt.where(Customer.user_id == current_user.id)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(or_(Customer.full_name.ilike(pattern), Customer.email.ilike(pattern), Customer.phone.ilike(pattern), Customer.city.ilike(pattern)))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Customer.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return PaginatedResponse(items=[_serialize_customer(db, c) for c in rows], total=total, page=page, page_size=page_size)


@router.get("/{customer_id}", response_model=CustomerRead)
def get_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CustomerRead:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Customer not found.")
    if current_user.role == UserRole.CUSTOMER and customer.user_id != current_user.id:
        raise ForbiddenError("You can only view your own profile.")
    return _serialize_customer(db, customer)


@router.post("", response_model=CustomerRead, status_code=status.HTTP_201_CREATED)
def create_customer(
    payload: CustomerCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> CustomerRead:
    email = payload.email.lower()
    if db.scalar(select(Customer.id).where(Customer.email == email)):
        raise ConflictError("Customer with this email already exists.")
    customer = Customer(**payload.model_dump(exclude={"email"}), email=email)
    db.add(customer)
    db.flush()
    log_action(db, action="customer.create", entity_type="customer", entity_id=customer.id, summary=f"Added customer {customer.full_name}", actor=actor)
    db.commit()
    db.refresh(customer)
    return _serialize_customer(db, customer)


@router.patch("/{customer_id}", response_model=CustomerRead)
def update_customer(
    customer_id: int,
    payload: CustomerUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> CustomerRead:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Customer not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates and updates["email"]:
        updates["email"] = updates["email"].lower()
        clash = db.scalar(select(Customer.id).where(Customer.email == updates["email"], Customer.id != customer.id))
        if clash:
            raise ConflictError("Another customer already uses this email.")
    for field, value in updates.items():
        setattr(customer, field, value)
    log_action(db, action="customer.update", entity_type="customer", entity_id=customer.id, summary=f"Updated customer {customer.full_name}", actor=actor)
    db.commit()
    db.refresh(customer)
    return _serialize_customer(db, customer)


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    customer = db.get(Customer, customer_id)
    if not customer:
        raise NotFoundError("Customer not found.")
    log_action(db, action="customer.delete", entity_type="customer", entity_id=customer.id, summary=f"Deleted customer {customer.full_name}", actor=actor)
    db.delete(customer)
    db.commit()
