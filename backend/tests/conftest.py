import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

os.environ["SEED_DEMO_DATA"] = "false"
for var in ("IDENTITY_DATABASE_URL", "FLEET_DATABASE_URL", "WORKSHOP_DATABASE_URL", "BILLING_DATABASE_URL", "TELEMETRY_DATABASE_URL"):
    os.environ[var] = "sqlite:///:memory:"

from app.core.database import (
    BillingBase, FleetBase, IdentityBase, TelemetryBase, WorkshopBase,
    get_billing_db, get_fleet_db, get_identity_db, get_telemetry_db, get_workshop_db,
)
from app.core.security import create_access_token, hash_password
from app.main import create_app
from app.models import Customer, FuelType, User, UserRole, Vehicle


def _make_memory_session(base) -> tuple[Session, object]:
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool, future=True)

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    base.metadata.create_all(bind=engine)
    return sessionmaker(bind=engine, autocommit=False, autoflush=False, future=True)(), engine


@pytest.fixture()
def db_cluster() -> Generator[dict[str, Session], None, None]:
    bases = {
        "identity": IdentityBase,
        "fleet": FleetBase,
        "workshop": WorkshopBase,
        "billing": BillingBase,
        "telemetry": TelemetryBase,
    }
    sessions: dict[str, Session] = {}
    engines: dict[str, object] = {}
    for key, base in bases.items():
        s, e = _make_memory_session(base)
        sessions[key] = s
        engines[key] = e
    try:
        yield sessions
    finally:
        for s in sessions.values():
            s.close()
        for key, base in bases.items():
            base.metadata.drop_all(bind=engines[key])


@pytest.fixture()
def client(db_cluster: dict[str, Session]) -> Generator[TestClient, None, None]:
    app = create_app()

    def _override(key: str):
        def _dep():
            yield db_cluster[key]
        return _dep

    app.dependency_overrides[get_identity_db] = _override("identity")
    app.dependency_overrides[get_fleet_db] = _override("fleet")
    app.dependency_overrides[get_workshop_db] = _override("workshop")
    app.dependency_overrides[get_billing_db] = _override("billing")
    app.dependency_overrides[get_telemetry_db] = _override("telemetry")
    with TestClient(app) as c:
        yield c


def make_user(identity_db: Session, email: str, role: UserRole, full_name: str = "Test User") -> User:
    user = User(full_name=full_name, email=email, hashed_password=hash_password("Secret@123"), role=role)
    identity_db.add(user)
    identity_db.commit()
    identity_db.refresh(user)
    return user


def auth_headers(user: User) -> dict[str, str]:
    token = create_access_token(user.id, user.role.value, extra_claims={"email": user.email})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(db_cluster: dict[str, Session]) -> dict[str, str]:
    return auth_headers(make_user(db_cluster["identity"], "admin@test.in", UserRole.ADMIN, "Admin"))


@pytest.fixture()
def advisor_headers(db_cluster: dict[str, Session]) -> dict[str, str]:
    return auth_headers(make_user(db_cluster["identity"], "advisor@test.in", UserRole.ADVISOR, "Advisor"))


@pytest.fixture()
def mechanic_user(db_cluster: dict[str, Session]) -> User:
    return make_user(db_cluster["identity"], "mech@test.in", UserRole.MECHANIC, "Mechanic")


@pytest.fixture()
def sample_customer_vehicle(db_cluster: dict[str, Session]) -> tuple[Customer, Vehicle]:
    cust = Customer(full_name="Aarav Mehta", email="aarav@example.in", phone="+91 98100 22334", city="Mumbai")
    db_cluster["identity"].add(cust)
    db_cluster["identity"].commit()
    db_cluster["identity"].refresh(cust)

    veh = Vehicle(
        customer_id=cust.id, registration_number="MH-01-XY-9999", vin="TESTVIN1234567890",
        make="Tata", model="Nexon", year=2024, fuel_type=FuelType.PETROL, odometer_km=12000,
    )
    db_cluster["fleet"].add(veh)
    db_cluster["fleet"].commit()
    db_cluster["fleet"].refresh(veh)
    return cust, veh
