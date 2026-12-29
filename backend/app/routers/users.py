from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_identity_db, get_telemetry_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import ConflictError, NotFoundError
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.schemas.auth import UserCreate, UserRead, UserUpdate
from app.services.audit import log_action

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/mechanics", response_model=list[UserRead])
def list_mechanics(identity_db: Session = Depends(get_identity_db), _user: User = Depends(get_current_user)) -> list[UserRead]:
    rows = identity_db.scalars(select(User).where(User.role == UserRole.MECHANIC, User.is_active.is_(True)).order_by(User.full_name)).all()
    return [UserRead.model_validate(m) for m in rows]


@router.get("", response_model=list[UserRead])
def list_users(role: UserRole | None = Query(default=None), identity_db: Session = Depends(get_identity_db), _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> list[UserRead]:
    stmt = select(User).order_by(User.created_at.desc())
    if role:
        stmt = stmt.where(User.role == role)
    return [UserRead.model_validate(u) for u in identity_db.scalars(stmt).all()]


@router.post("", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def create_user(payload: UserCreate, identity_db: Session = Depends(get_identity_db), telemetry_db: Session = Depends(get_telemetry_db), admin: User = Depends(require_roles(UserRole.ADMIN))) -> UserRead:
    email = payload.email.lower()
    if identity_db.scalar(select(User.id).where(User.email == email)):
        raise ConflictError("User email already exists.")
    user = User(full_name=payload.full_name.strip(), email=email, phone=payload.phone, role=payload.role, specialization=payload.specialization, hashed_password=hash_password(payload.password))
    identity_db.add(user)
    identity_db.commit()
    identity_db.refresh(user)
    log_action(telemetry_db, action="user.create", entity_type="user", entity_id=user.id, summary=f"Created {user.role.value} account for {user.email}", actor=admin)
    return UserRead.model_validate(user)


@router.patch("/{user_id}", response_model=UserRead)
def update_user(user_id: int, payload: UserUpdate, identity_db: Session = Depends(get_identity_db), telemetry_db: Session = Depends(get_telemetry_db), admin: User = Depends(require_roles(UserRole.ADMIN))) -> UserRead:
    user = identity_db.get(User, user_id)
    if not user:
        raise NotFoundError("User not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    identity_db.commit()
    identity_db.refresh(user)
    log_action(telemetry_db, action="user.update", entity_type="user", entity_id=user.id, summary=f"Updated user {user.email}", actor=admin)
    return UserRead.model_validate(user)
