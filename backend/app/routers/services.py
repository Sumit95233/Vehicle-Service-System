from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.models.service_catalog import ServiceCatalogItem
from app.models.user import User, UserRole
from app.schemas.service import ServiceCatalogCreate, ServiceCatalogRead, ServiceCatalogUpdate
from app.services.audit import log_action

router = APIRouter(prefix="/services", tags=["Service Catalog"])


@router.get("", response_model=list[ServiceCatalogRead])
def list_services(
    category: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
) -> list[ServiceCatalogRead]:
    stmt = select(ServiceCatalogItem)
    if not include_inactive:
        stmt = stmt.where(ServiceCatalogItem.is_active.is_(True))
    if category:
        stmt = stmt.where(ServiceCatalogItem.category == category)
    return [ServiceCatalogRead.model_validate(s) for s in db.scalars(stmt.order_by(ServiceCatalogItem.category, ServiceCatalogItem.name)).all()]


@router.post("", response_model=ServiceCatalogRead, status_code=status.HTTP_201_CREATED)
def create_service(
    payload: ServiceCatalogCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> ServiceCatalogRead:
    code = payload.code.strip().upper()
    if db.scalar(select(ServiceCatalogItem.id).where(ServiceCatalogItem.code == code)):
        raise ConflictError(f"Service code {code} already exists.")
    item = ServiceCatalogItem(**payload.model_dump(exclude={"code"}), code=code)
    db.add(item)
    db.flush()
    log_action(db, action="service.create", entity_type="service_catalog", entity_id=item.id, summary=f"Added service {item.code}: {item.name}", actor=actor)
    db.commit()
    db.refresh(item)
    return ServiceCatalogRead.model_validate(item)


@router.patch("/{service_id}", response_model=ServiceCatalogRead)
def update_service(
    service_id: int,
    payload: ServiceCatalogUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> ServiceCatalogRead:
    item = db.get(ServiceCatalogItem, service_id)
    if not item:
        raise NotFoundError("Service item not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    log_action(db, action="service.update", entity_type="service_catalog", entity_id=item.id, summary=f"Updated service {item.code}", actor=actor)
    db.commit()
    db.refresh(item)
    return ServiceCatalogRead.model_validate(item)
