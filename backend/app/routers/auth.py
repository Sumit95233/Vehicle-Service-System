from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_identity_db, get_telemetry_db
from app.core.deps import get_current_user
from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.customer import Customer
from app.models.user import User, UserRole
from app.schemas.auth import DemoAccountRead, LoginRequest, TokenResponse, UserRead, UserRegister
from app.services.audit import log_action
from app.services.seed import DEMO_ACCOUNTS

router = APIRouter(prefix="/auth", tags=["Auth"])


@router.get("/demo-accounts", response_model=list[DemoAccountRead])
def list_demo_accounts() -> list[DemoAccountRead]:
    return [DemoAccountRead(**acc) for acc in DEMO_ACCOUNTS]


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: UserRegister,
    identity_db: Session = Depends(get_identity_db),
    telemetry_db: Session = Depends(get_telemetry_db),
) -> TokenResponse:
    email = payload.email.lower()
    if identity_db.scalar(select(User.id).where(User.email == email)):
        raise ConflictError("An account with this email already exists.")
    user = User(full_name=payload.full_name.strip(), email=email, phone=payload.phone, hashed_password=hash_password(payload.password), role=UserRole.CUSTOMER)
    identity_db.add(user)
    identity_db.flush()
    existing_customer = identity_db.scalar(select(Customer).where(Customer.email == email))
    if existing_customer:
        existing_customer.user_id = user.id
    else:
        identity_db.add(Customer(user_id=user.id, full_name=user.full_name, email=user.email, phone=user.phone or "+91 00000 00000"))
    identity_db.commit()
    identity_db.refresh(user)
    log_action(telemetry_db, action="auth.register", entity_type="user", entity_id=user.id, summary=f"Customer registered: {user.email}", actor=user)
    token = create_access_token(user.id, user.role.value, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, identity_db: Session = Depends(get_identity_db)) -> TokenResponse:
    user = identity_db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.hashed_password):
        raise UnauthorizedError("Invalid email or password.")
    if not user.is_active:
        raise UnauthorizedError("This account has been deactivated.")
    token = create_access_token(user.id, user.role.value, extra_claims={"email": user.email})
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.get("/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)) -> UserRead:
    return UserRead.model_validate(current_user)
