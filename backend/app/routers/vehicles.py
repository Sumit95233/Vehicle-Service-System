from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_fleet_db, get_identity_db, get_telemetry_db, get_workshop_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import BusinessRuleError, ConflictError, ForbiddenError, NotFoundError
from app.models.customer import Customer
from app.models.user import User, UserRole
from app.models.vehicle import FuelType, Vehicle, VehicleStatus
from app.models.work_order import WorkOrder
from app.schemas.customer import PaginatedResponse
from app.schemas.vehicle import OdometerUpdateRequest, VehicleCreate, VehicleRead, VehicleUpdate
from app.services.audit import log_action
from app.services.export_service import build_csv

router = APIRouter(prefix="/vehicles", tags=["Vehicles"])


def _serialize_vehicles(rows: list[Vehicle], identity_db: Session, workshop_db: Session) -> list[VehicleRead]:
    if not rows:
        return []
    cids = list({v.customer_id for v in rows})
    vids = [v.id for v in rows]
    cust_map = {c.id: c.full_name for c in identity_db.scalars(select(Customer).where(Customer.id.in_(cids))).all()}
    svc_counts = dict(workshop_db.execute(select(WorkOrder.vehicle_id, func.count(WorkOrder.id)).where(WorkOrder.vehicle_id.in_(vids)).group_by(WorkOrder.vehicle_id)).all())
    out: list[VehicleRead] = []
    for v in rows:
        d = VehicleRead.model_validate(v)
        d.customer_name = cust_map.get(v.customer_id)
        d.service_count = int(svc_counts.get(v.id, 0))
        out.append(d)
    return out


@router.get("/export/csv")
def export_vehicles_csv(fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db), _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> Response:
    vehicles = fleet_db.scalars(select(Vehicle).order_by(Vehicle.id)).all()
    cust_map = {c.id: c.full_name for c in identity_db.scalars(select(Customer)).all()}
    csv_text = build_csv(
        ["ID", "Registration", "VIN", "Make", "Model", "Year", "Fuel", "Odometer (km)", "Status", "Owner"],
        [[v.id, v.registration_number, v.vin, v.make, v.model, v.year, v.fuel_type.value, v.odometer_km, v.status.value, cust_map.get(v.customer_id, "")] for v in vehicles],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=vehicles.csv"})


@router.get("", response_model=PaginatedResponse[VehicleRead])
def list_vehicles(
    search: str | None = Query(default=None), fuel_type: FuelType | None = Query(default=None),
    vehicle_status: VehicleStatus | None = Query(default=None, alias="status"), customer_id: int | None = Query(default=None),
    page: int = Query(default=1, ge=1), page_size: int = Query(default=24, ge=1, le=100),
    fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db),
    workshop_db: Session = Depends(get_workshop_db), current_user: User = Depends(get_current_user),
) -> PaginatedResponse[VehicleRead]:
    stmt = select(Vehicle)
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return PaginatedResponse(items=[], total=0, page=page, page_size=page_size)
        stmt = stmt.where(Vehicle.customer_id == cust.id)
    if customer_id:
        stmt = stmt.where(Vehicle.customer_id == customer_id)
    if fuel_type:
        stmt = stmt.where(Vehicle.fuel_type == fuel_type)
    if vehicle_status:
        stmt = stmt.where(Vehicle.status == vehicle_status)
    if search:
        p = f"%{search.strip()}%"
        stmt = stmt.where(or_(Vehicle.registration_number.ilike(p), Vehicle.vin.ilike(p), Vehicle.make.ilike(p), Vehicle.model.ilike(p)))
    total = fleet_db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = fleet_db.scalars(stmt.order_by(Vehicle.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return PaginatedResponse(items=_serialize_vehicles(rows, identity_db, workshop_db), total=total, page=page, page_size=page_size)


@router.get("/{vehicle_id}", response_model=VehicleRead)
def get_vehicle(
    vehicle_id: int, fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db),
    workshop_db: Session = Depends(get_workshop_db), current_user: User = Depends(get_current_user),
) -> VehicleRead:
    vehicle = fleet_db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.get(Customer, vehicle.customer_id)
        if not cust or cust.user_id != current_user.id:
            raise ForbiddenError("You can only view your own vehicles.")
    return _serialize_vehicles([vehicle], identity_db, workshop_db)[0]


@router.post("", response_model=VehicleRead, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: VehicleCreate, fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db),
    workshop_db: Session = Depends(get_workshop_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> VehicleRead:
    if not identity_db.get(Customer, payload.customer_id):
        raise NotFoundError("Referenced customer does not exist.")
    if fleet_db.scalar(select(Vehicle.id).where(Vehicle.registration_number == payload.registration_number)):
        raise ConflictError(f"Vehicle with plate {payload.registration_number} already exists.")
    if fleet_db.scalar(select(Vehicle.id).where(Vehicle.vin == payload.vin)):
        raise ConflictError(f"Vehicle with VIN {payload.vin} already exists.")
    vehicle = Vehicle(**payload.model_dump())
    fleet_db.add(vehicle)
    fleet_db.commit()
    fleet_db.refresh(vehicle)
    log_action(telemetry_db, action="vehicle.create", entity_type="vehicle", entity_id=vehicle.id, summary=f"Registered {vehicle.registration_number} ({vehicle.make} {vehicle.model})", actor=actor)
    return _serialize_vehicles([vehicle], identity_db, workshop_db)[0]


@router.patch("/{vehicle_id}", response_model=VehicleRead)
def update_vehicle(
    vehicle_id: int, payload: VehicleUpdate, fleet_db: Session = Depends(get_fleet_db),
    identity_db: Session = Depends(get_identity_db), workshop_db: Session = Depends(get_workshop_db),
    telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> VehicleRead:
    vehicle = fleet_db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    updates = payload.model_dump(exclude_unset=True)
    if updates.get("registration_number"):
        plate = updates["registration_number"].strip().upper()
        if fleet_db.scalar(select(Vehicle.id).where(Vehicle.registration_number == plate, Vehicle.id != vehicle.id)):
            raise ConflictError(f"Registration number {plate} is already in use.")
        updates["registration_number"] = plate
    for field, value in updates.items():
        setattr(vehicle, field, value)
    fleet_db.commit()
    fleet_db.refresh(vehicle)
    log_action(telemetry_db, action="vehicle.update", entity_type="vehicle", entity_id=vehicle.id, summary=f"Updated vehicle {vehicle.registration_number}", actor=actor)
    return _serialize_vehicles([vehicle], identity_db, workshop_db)[0]


@router.patch("/{vehicle_id}/odometer", response_model=VehicleRead)
def update_odometer(
    vehicle_id: int, payload: OdometerUpdateRequest, fleet_db: Session = Depends(get_fleet_db),
    identity_db: Session = Depends(get_identity_db), workshop_db: Session = Depends(get_workshop_db),
    telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC)),
) -> VehicleRead:
    vehicle = fleet_db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    if payload.odometer_km < vehicle.odometer_km:
        raise BusinessRuleError(f"New odometer ({payload.odometer_km} km) cannot be lower than current reading ({vehicle.odometer_km} km).")
    vehicle.odometer_km = payload.odometer_km
    fleet_db.commit()
    fleet_db.refresh(vehicle)
    log_action(telemetry_db, action="vehicle.odometer", entity_type="vehicle", entity_id=vehicle.id, summary=f"Updated {vehicle.registration_number} odometer to {payload.odometer_km} km", actor=actor)
    return _serialize_vehicles([vehicle], identity_db, workshop_db)[0]


@router.delete("/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(
    vehicle_id: int, fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db),
    actor: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    vehicle = fleet_db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    plate = vehicle.registration_number
    fleet_db.delete(vehicle)
    fleet_db.commit()
    log_action(telemetry_db, action="vehicle.delete", entity_type="vehicle", entity_id=vehicle_id, summary=f"Removed vehicle {plate}", actor=actor)
