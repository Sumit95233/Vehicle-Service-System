import time
from collections.abc import Generator
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, event, func, select, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings

settings = get_settings()
settings.ensure_sqlite_dirs()


class IdentityBase(DeclarativeBase):
    """ORM base for identity.db (users & customers)."""


class FleetBase(DeclarativeBase):
    """ORM base for fleet.db (vehicles, schedules, reminders, fuel logs)."""


class WorkshopBase(DeclarativeBase):
    """ORM base for workshop.db (catalog, bays, parts, work orders)."""


class BillingBase(DeclarativeBase):
    """ORM base for billing.db (invoices & payments)."""


class TelemetryBase(DeclarativeBase):
    """ORM base for telemetry.db (audit logs & activity trail)."""


def build_domain_engine(database_url: str) -> Engine:
    """Create a tuned SQLAlchemy engine with SQLite WAL mode and busy timeout."""
    kwargs: dict[str, Any] = {"future": True}
    is_sqlite = database_url.startswith("sqlite")
    is_memory = database_url.endswith(":memory:")
    if is_sqlite:
        kwargs["connect_args"] = {"check_same_thread": False, "timeout": 15}
        if is_memory:
            kwargs["poolclass"] = StaticPool

    eng = create_engine(database_url, **kwargs)
    if is_sqlite:
        @event.listens_for(eng, "connect")
        def _configure_sqlite(dbapi_conn, _record):
            cur = dbapi_conn.cursor()
            cur.execute("PRAGMA foreign_keys=ON")
            cur.execute("PRAGMA busy_timeout=5000")
            if not is_memory:
                cur.execute("PRAGMA journal_mode=WAL")
                cur.execute("PRAGMA synchronous=NORMAL")
                cur.execute("PRAGMA temp_store=MEMORY")
            cur.close()
    return eng


@dataclass(frozen=True)
class DomainDB:
    key: str
    label: str
    purpose: str
    url: str
    base: type[DeclarativeBase]
    engine: Engine
    session_factory: sessionmaker[Session]


def _make_domain(key: str, label: str, purpose: str, url: str, base: type[DeclarativeBase]) -> DomainDB:
    eng = build_domain_engine(url)
    factory = sessionmaker(autocommit=False, autoflush=False, bind=eng, future=True)
    return DomainDB(key=key, label=label, purpose=purpose, url=url, base=base, engine=eng, session_factory=factory)


identity_db = _make_domain(
    "identity",
    "Identity DB",
    "Users, RBAC credentials & customer profiles",
    settings.identity_database_url,
    IdentityBase,
)
fleet_db = _make_domain(
    "fleet",
    "Fleet DB",
    "Vehicles, odometer logs, maintenance plans & fuel telemetry",
    settings.fleet_database_url,
    FleetBase,
)
workshop_db = _make_domain(
    "workshop",
    "Workshop DB",
    "Service catalog, bays, spare parts inventory & work orders",
    settings.workshop_database_url,
    WorkshopBase,
)
billing_db = _make_domain(
    "billing",
    "Billing DB",
    "GST tax invoices, CGST/SGST splits & payment ledger",
    settings.billing_database_url,
    BillingBase,
)
telemetry_db = _make_domain(
    "telemetry",
    "Telemetry DB",
    "Immutable audit logs isolated from operational writes",
    settings.telemetry_database_url,
    TelemetryBase,
)

DB_CLUSTER: dict[str, DomainDB] = {
    "identity": identity_db,
    "fleet": fleet_db,
    "workshop": workshop_db,
    "billing": billing_db,
    "telemetry": telemetry_db,
}

# Convenient session factory aliases
IdentitySessionLocal = identity_db.session_factory
FleetSessionLocal = fleet_db.session_factory
WorkshopSessionLocal = workshop_db.session_factory
BillingSessionLocal = billing_db.session_factory
TelemetrySessionLocal = telemetry_db.session_factory


def _yield_session(factory: sessionmaker[Session]) -> Generator[Session, None, None]:
    session = factory()
    try:
        yield session
    finally:
        session.close()


def get_identity_db() -> Generator[Session, None, None]:
    yield from _yield_session(IdentitySessionLocal)


def get_fleet_db() -> Generator[Session, None, None]:
    yield from _yield_session(FleetSessionLocal)


def get_workshop_db() -> Generator[Session, None, None]:
    yield from _yield_session(WorkshopSessionLocal)


def get_billing_db() -> Generator[Session, None, None]:
    yield from _yield_session(BillingSessionLocal)


def get_telemetry_db() -> Generator[Session, None, None]:
    yield from _yield_session(TelemetrySessionLocal)


def init_all_dbs() -> None:
    """Initialize tables independently across all five domain databases."""
    import app.models  # noqa: F401
    for domain in DB_CLUSTER.values():
        domain.base.metadata.create_all(bind=domain.engine)


def get_cluster_health(active_sessions: dict[str, Session] | None = None) -> list[dict[str, Any]]:
    """Inspect live health, latency, WAL mode, size, and row counts for every domain DB."""
    import app.models  # noqa: F401

    report: list[dict[str, Any]] = []
    for key, domain in DB_CLUSTER.items():
        start = time.perf_counter()
        session = (active_sessions or {}).get(key)
        owns_session = session is None
        if owns_session:
            session = domain.session_factory()
        try:
            session.execute(text("SELECT 1"))
            latency_ms = round((time.perf_counter() - start) * 1000, 2)
            journal_mode = "memory"
            file_size_kb = 0.0
            engine_name = domain.engine.dialect.name
            if engine_name == "sqlite":
                jm = session.execute(text("PRAGMA journal_mode")).scalar()
                journal_mode = str(jm or "unknown").upper()
                if domain.url.startswith("sqlite:///") and not domain.url.endswith(":memory:"):
                    db_file = Path(domain.url.replace("sqlite:///", "", 1))
                    if db_file.exists():
                        file_size_kb = round(db_file.stat().st_size / 1024, 1)
            else:
                journal_mode = engine_name.upper()

            tables: list[dict[str, Any]] = []
            total_rows = 0
            for table_name, table in domain.base.metadata.tables.items():
                count = session.scalar(select(func.count()).select_from(table)) or 0
                total_rows += int(count)
                tables.append({"name": table_name, "rows": int(count)})

            report.append({
                "key": key,
                "label": domain.label,
                "purpose": domain.purpose,
                "engine": engine_name,
                "target": Path(domain.url.replace("sqlite:///", "", 1)).name if domain.url.startswith("sqlite:///") and not domain.url.endswith(":memory:") else domain.url.split("://")[0],
                "journal_mode": journal_mode,
                "status": "online",
                "latency_ms": latency_ms,
                "size_kb": file_size_kb,
                "table_count": len(tables),
                "total_rows": total_rows,
                "tables": tables,
            })
        except Exception as exc:
            report.append({
                "key": key,
                "label": domain.label,
                "purpose": domain.purpose,
                "engine": domain.engine.dialect.name,
                "target": key,
                "journal_mode": "UNKNOWN",
                "status": "degraded",
                "latency_ms": round((time.perf_counter() - start) * 1000, 2),
                "size_kb": 0.0,
                "table_count": 0,
                "total_rows": 0,
                "tables": [],
                "error": str(exc),
            })
        finally:
            if owns_session:
                session.close()
    return report
