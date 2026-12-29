import logging

from sqlalchemy.orm import Session

from app.core.database import TelemetrySessionLocal
from app.models.audit_log import AuditLog
from app.models.user import User

logger = logging.getLogger("autopulse.audit")


def log_action(
    telemetry_db: Session | None = None,
    *,
    action: str,
    entity_type: str,
    summary: str,
    entity_id: str | int | None = None,
    actor: User | None = None,
) -> AuditLog | None:
    """Write an audit trail event into telemetry.db without blocking operational DB locks."""
    owns_session = telemetry_db is None
    session = telemetry_db or TelemetrySessionLocal()
    try:
        entry = AuditLog(
            actor_id=actor.id if actor else None,
            actor_email=actor.email if actor else "system",
            action=action,
            entity_type=entity_type,
            entity_id=str(entity_id) if entity_id is not None else None,
            summary=summary,
        )
        session.add(entry)
        session.commit()
        return entry
    except Exception:
        session.rollback()
        logger.exception("Failed to write audit log event: %s", action)
        return None
    finally:
        if owns_session:
            session.close()
