import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

os.environ["SEED_DEMO_DATA"] = "false"
os.environ["DATABASE_URL"] = "sqlite:///:memory:"

from app.core.database import Base, get_db
from app.core.security import create_access_token, hash_password
from app.main import create_app
from app.models import Customer, User, UserRole, Vehicle, FuelType


@pytest.fixture()
def db_session() -> Generator[Session, None, None]:
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool, future=True)

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autocommit=False, autoflush=False, future=True)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def _override_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = _override_db
    with TestClient(app) as c:
        yield c


def make_user(db: Session, email: str, role: UserRole, full_name: str = "Test User") -> User:
    user = User(full_name=full_name, email=email, hashed_password=hash_password("Secret@123"), role=role)
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def auth_headers(user: User) -> dict[str, str]:
    token = create_access_token(user.id, user.role.value, extra_claims={"email": user.email})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(db_session: Session) -> dict[str, str]:
    return auth_headers(make_user(db_session, "admin@test.in", UserRole.ADMIN, "Admin"))


@pytest.fixture()
def advisor_headers(db_session: Session) -> dict[str, str]:
    return auth_headers(make_user(db_session, "advisor@test.in", UserRole.ADVISOR, "Advisor"))


@pytest.fixture()
def mechanic_user(db_session: Session) -> User:
    return make_user(db_session, "mech@test.in", UserRole.MECHANIC, "Mechanic")


@pytest.fixture()
def sample_customer_vehicle(db_session: Session) -> tuple[Customer, Vehicle]:
    cust = Customer(full_name="Aarav Mehta", email="aarav@example.in", phone="+91 98100 22334", city="Mumbai")
    db_session.add(cust)
    db_session.flush()
    veh = Vehicle(
        customer_id=cust.id, registration_number="MH-01-XY-9999", vin="TESTVIN1234567890",
        make="Tata", model="Nexon", year=2024, fuel_type=FuelType.PETROL, odometer_km=12000,
    )
    db_session.add(veh)
    db_session.commit()
    db_session.refresh(cust)
    db_session.refresh(veh)
    return cust, veh
