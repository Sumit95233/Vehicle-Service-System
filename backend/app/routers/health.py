from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import (
    get_billing_db, get_cluster_health, get_fleet_db,
    get_identity_db, get_telemetry_db, get_workshop_db,
)

router = APIRouter(tags=["Health"])
settings = get_settings()


@router.get("/health")
def health_check(
    identity_db: Session = Depends(get_identity_db),
    fleet_db: Session = Depends(get_fleet_db),
    workshop_db: Session = Depends(get_workshop_db),
    billing_db: Session = Depends(get_billing_db),
    telemetry_db: Session = Depends(get_telemetry_db),
) -> dict:
    cluster = get_cluster_health({
        "identity": identity_db, "fleet": fleet_db, "workshop": workshop_db,
        "billing": billing_db, "telemetry": telemetry_db,
    })
    all_ok = all(d["status"] == "online" for d in cluster)
    return {
        "status": "ok" if all_ok else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
        "architecture": "multi-db-domain-isolated",
        "databases_online": sum(1 for d in cluster if d["status"] == "online"),
        "databases_total": len(cluster),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
