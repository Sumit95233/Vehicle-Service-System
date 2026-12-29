from sqlalchemy.orm import Session

from app.models.audit_log import AuditLog
from app.models.user import User


def log_action(
    db: Session,
    *,
    action: str,
    entity_type: str,
    summary: str,
    entity_id: str | int | None = None,
    actor: User | None = None,
) -> AuditLog:
    """Record an audit trail entry for a state-changing domain action."""
    entry = AuditLog(
        actor_id=actor.id if actor else None,
        actor_email=actor.email if actor else "system",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        summary=summary,
    )
    db.add(entry)
    return entry
