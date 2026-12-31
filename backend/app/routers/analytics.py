from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_billing_db, get_fleet_db, get_identity_db, get_telemetry_db, get_workshop_db
from app.core.deps import get_current_user, require_roles
from app.models.audit_log import AuditLog
from app.models.customer import Customer
from app.models.user import User, UserRole
from app.schemas.analytics import AuditLogRead, DashboardSummary
from app.services.analytics_service import build_dashboard_summary

router = APIRouter(tags=["Analytics & Audit"])


@router.get("/analytics/dashboard", response_model=DashboardSummary)
def get_dashboard(
    identity_db: Session = Depends(get_identity_db), fleet_db: Session = Depends(get_fleet_db),
    workshop_db: Session = Depends(get_workshop_db), billing_db: Session = Depends(get_billing_db),
    current_user: User = Depends(get_current_user),
) -> DashboardSummary:
    customer_id: int | None = None
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return build_dashboard_summary(identity_db, fleet_db, workshop_db, billing_db, customer_id=-1)
        customer_id = cust.id
    return build_dashboard_summary(identity_db, fleet_db, workshop_db, billing_db, customer_id=customer_id)


@router.get("/audit-logs", response_model=list[AuditLogRead])
def list_audit_logs(limit: int = Query(default=50, ge=1, le=200), entity_type: str | None = Query(default=None), telemetry_db: Session = Depends(get_telemetry_db), _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> list[AuditLogRead]:
    stmt = select(AuditLog)
    if entity_type:
        stmt = stmt.where(AuditLog.entity_type == entity_type)
    return [AuditLogRead.model_validate(r) for r in telemetry_db.scalars(stmt.order_by(AuditLog.created_at.desc()).limit(limit)).all()]
