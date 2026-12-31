from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.core.database import get_telemetry_db, get_workshop_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.models.part import Part
from app.models.user import User, UserRole
from app.schemas.part import PartCreate, PartRead, PartUpdate, StockAdjustmentRequest
from app.services.audit import log_action
from app.services.export_service import build_csv
from app.services.inventory_service import adjust_part_stock

router = APIRouter(prefix="/parts", tags=["Inventory"])


@router.get("/export/csv")
def export_parts_csv(
    workshop_db: Session = Depends(get_workshop_db),
    _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> Response:
    parts = workshop_db.scalars(select(Part).where(Part.is_active.is_(True)).order_by(Part.sku)).all()
    csv_text = build_csv(
        ["SKU", "Name", "Category", "Brand", "Supplier", "Unit Cost (INR)", "Selling Price (INR)", "Stock", "Reorder Level", "Bin", "Low Stock"],
        [[p.sku, p.name, p.category, p.brand or "", p.supplier or "", p.unit_cost, p.unit_price, p.quantity_in_stock, p.reorder_level, p.bin_location or "", "YES" if p.quantity_in_stock <= p.reorder_level else "NO"] for p in parts],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=inventory_parts.csv"})


@router.get("", response_model=list[PartRead])
def list_parts(search: str | None = Query(default=None), category: str | None = Query(default=None), low_stock_only: bool = Query(default=False), workshop_db: Session = Depends(get_workshop_db), _user: User = Depends(get_current_user)) -> list[PartRead]:
    stmt = select(Part).where(Part.is_active.is_(True))
    if category:
        stmt = stmt.where(Part.category == category)
    if low_stock_only:
        stmt = stmt.where(Part.quantity_in_stock <= Part.reorder_level)
    if search:
        p = f"%{search.strip()}%"
        stmt = stmt.where(or_(Part.sku.ilike(p), Part.name.ilike(p), Part.brand.ilike(p)))
    return [PartRead.model_validate(row) for row in workshop_db.scalars(stmt.order_by(Part.name)).all()]


@router.post("", response_model=PartRead, status_code=status.HTTP_201_CREATED)
def create_part(payload: PartCreate, workshop_db: Session = Depends(get_workshop_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> PartRead:
    sku = payload.sku.strip().upper()
    if workshop_db.scalar(select(Part.id).where(Part.sku == sku)):
        raise ConflictError(f"Part SKU {sku} already exists.")
    part = Part(**payload.model_dump(exclude={"sku"}), sku=sku)
    workshop_db.add(part)
    workshop_db.commit()
    workshop_db.refresh(part)
    log_action(telemetry_db, action="part.create", entity_type="part", entity_id=part.id, summary=f"Added part {part.sku} ({part.name})", actor=actor)
    return PartRead.model_validate(part)


@router.patch("/{part_id}", response_model=PartRead)
def update_part(part_id: int, payload: PartUpdate, workshop_db: Session = Depends(get_workshop_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> PartRead:
    part = workshop_db.get(Part, part_id)
    if not part:
        raise NotFoundError("Part not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(part, field, value)
    workshop_db.commit()
    workshop_db.refresh(part)
    log_action(telemetry_db, action="part.update", entity_type="part", entity_id=part.id, summary=f"Updated part {part.sku}", actor=actor)
    return PartRead.model_validate(part)


@router.post("/{part_id}/adjust", response_model=PartRead)
def adjust_stock(part_id: int, payload: StockAdjustmentRequest, workshop_db: Session = Depends(get_workshop_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> PartRead:
    part = workshop_db.get(Part, part_id)
    if not part:
        raise NotFoundError("Part not found.")
    adjust_part_stock(workshop_db, part, payload.delta)
    workshop_db.commit()
    workshop_db.refresh(part)
    log_action(telemetry_db, action="part.adjust", entity_type="part", entity_id=part.id, summary=f"Adjusted {part.sku} stock by {payload.delta:+d} ({payload.reason})", actor=actor)
    return PartRead.model_validate(part)
