from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models.audit_log import AuditLog
from app.models.user import User, UserRole
from app.schemas.analytics import AuditLogRead, DashboardSummary
from app.services.analytics_service import build_dashboard_summary

router = APIRouter(tags=["Analytics & Audit"])


@router.get("/analytics/dashboard", response_model=DashboardSummary)
def get_dashboard(db: Session = Depends(get_db), _user: User = Depends(get_current_user)) -> DashboardSummary:
    return build_dashboard_summary(db)


@router.get("/audit-logs", response_model=list[AuditLogRead])
def list_audit_logs(limit: int = Query(default=50, ge=1, le=200), entity_type: str | None = Query(default=None), db: Session = Depends(get_db), _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> list[AuditLogRead]:
    stmt = select(AuditLog)
    if entity_type:
        stmt = stmt.where(AuditLog.entity_type == entity_type)
    return [AuditLogRead.model_validate(r) for r in db.scalars(stmt.order_by(AuditLog.created_at.desc()).limit(limit)).all()]
