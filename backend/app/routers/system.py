from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import (
    get_billing_db, get_cluster_health, get_fleet_db,
    get_identity_db, get_telemetry_db, get_workshop_db,
)
from app.core.deps import require_roles
from app.models.user import User, UserRole

router = APIRouter(prefix="/system", tags=["System & Databases"])


@router.get("/databases")
def list_databases(
    identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db),
    workshop_db: Session = Depends(get_workshop_db),
    billing_db: Session = Depends(get_billing_db),
    telemetry_db: Session = Depends(get_telemetry_db),
    _user: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC)),
) -> dict:
    cluster = get_cluster_health({
        "identity": identity_db, "fleet": fleet_db, "workshop": workshop_db,
        "billing": billing_db, "telemetry": telemetry_db,
    })
    return {
        "architecture": "5-database domain isolation (SQLite WAL / PostgreSQL ready)",
        "online_count": sum(1 for d in cluster if d["status"] == "online"),
        "total_count": len(cluster),
        "total_rows": sum(d["total_rows"] for d in cluster),
        "databases": cluster,
    }