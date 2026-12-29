from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.models.part import Part
from app.models.user import User, UserRole
from app.schemas.part import PartCreate, PartRead, PartUpdate, StockAdjustmentRequest
from app.services.audit import log_action
from app.services.inventory_service import adjust_part_stock

router = APIRouter(prefix="/parts", tags=["Inventory"])


@router.get("", response_model=list[PartRead])
def list_parts(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    low_stock_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[PartRead]:
    stmt = select(Part).where(Part.is_active.is_(True))
    if category:
        stmt = stmt.where(Part.category == category)
    if low_stock_only:
        stmt = stmt.where(Part.quantity_in_stock <= Part.reorder_level)
    if search:
        p = f"%{search.strip()}%"
        stmt = stmt.where(or_(Part.sku.ilike(p), Part.name.ilike(p), Part.brand.ilike(p)))
    return [PartRead.model_validate(row) for row in db.scalars(stmt.order_by(Part.name)).all()]


@router.post("", response_model=PartRead, status_code=status.HTTP_201_CREATED)
def create_part(payload: PartCreate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> PartRead:
    sku = payload.sku.strip().upper()
    if db.scalar(select(Part.id).where(Part.sku == sku)):
        raise ConflictError(f"Part SKU {sku} already exists.")
    part = Part(**payload.model_dump(exclude={"sku"}), sku=sku)
    db.add(part)
    db.flush()
    log_action(db, action="part.create", entity_type="part", entity_id=part.id, summary=f"Added part {part.sku} ({part.name})", actor=actor)
    db.commit()
    db.refresh(part)
    return PartRead.model_validate(part)


@router.patch("/{part_id}", response_model=PartRead)
def update_part(part_id: int, payload: PartUpdate, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> PartRead:
    part = db.get(Part, part_id)
    if not part:
        raise NotFoundError("Part not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(part, field, value)
    log_action(db, action="part.update", entity_type="part", entity_id=part.id, summary=f"Updated part {part.sku}", actor=actor)
    db.commit()
    db.refresh(part)
    return PartRead.model_validate(part)


@router.post("/{part_id}/adjust", response_model=PartRead)
def adjust_stock(part_id: int, payload: StockAdjustmentRequest, db: Session = Depends(get_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> PartRead:
    part = db.get(Part, part_id)
    if not part:
        raise NotFoundError("Part not found.")
    adjust_part_stock(db, part, payload.delta)
    log_action(db, action="part.adjust", entity_type="part", entity_id=part.id, summary=f"Adjusted {part.sku} stock by {payload.delta:+d} ({payload.reason})", actor=actor)
    db.commit()
    db.refresh(part)
    return PartRead.model_validate(part)
