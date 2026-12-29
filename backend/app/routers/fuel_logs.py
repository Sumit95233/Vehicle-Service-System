from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_fleet_db, get_identity_db, get_telemetry_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import NotFoundError
from app.models.customer import Customer
from app.models.fuel_log import FuelLog
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.schemas.analytics import FuelLogCreate, FuelLogRead
from app.services.audit import log_action
from app.services.fuel_service import enrich_fuel_logs

router = APIRouter(prefix="/fuel-logs", tags=["Fuel Logs"])


@router.get("", response_model=list[FuelLogRead])
def list_fuel_logs(vehicle_id: int | None = Query(default=None), fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db), current_user: User = Depends(get_current_user)) -> list[FuelLogRead]:
    stmt = select(FuelLog).options(joinedload(FuelLog.vehicle))
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return []
        stmt = stmt.join(Vehicle).where(Vehicle.customer_id == cust.id)
    if vehicle_id:
        stmt = stmt.where(FuelLog.vehicle_id == vehicle_id)
    rows = fleet_db.scalars(stmt.order_by(FuelLog.fill_date.desc(), FuelLog.odometer_km.desc())).all()
    return [FuelLogRead(**item) for item in enrich_fuel_logs(rows)]


@router.post("", response_model=FuelLogRead, status_code=status.HTTP_201_CREATED)
def create_fuel_log(payload: FuelLogCreate, fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC))) -> FuelLogRead:
    vehicle = fleet_db.get(Vehicle, payload.vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    entry = FuelLog(**payload.model_dump())
    fleet_db.add(entry)
    if payload.odometer_km > vehicle.odometer_km:
        vehicle.odometer_km = payload.odometer_km
    fleet_db.commit()
    log_action(telemetry_db, action="fuel_log.create", entity_type="fuel_log", entity_id=entry.id, summary=f"Logged {payload.liters}L fuel fill for {vehicle.registration_number}", actor=actor)
    rows = fleet_db.scalars(select(FuelLog).options(joinedload(FuelLog.vehicle)).where(FuelLog.vehicle_id == vehicle.id)).all()
    enriched = next(item for item in enrich_fuel_logs(rows) if item["id"] == entry.id)
    return FuelLogRead(**enriched)
