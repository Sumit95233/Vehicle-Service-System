from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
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


def _serialize_vehicle(db: Session, vehicle: Vehicle) -> VehicleRead:
    count = db.scalar(select(func.count(WorkOrder.id)).where(WorkOrder.vehicle_id == vehicle.id)) or 0
    data = VehicleRead.model_validate(vehicle)
    data.customer_name = vehicle.customer.full_name if vehicle.customer else None
    data.service_count = count
    return data


@router.get("/export/csv")
def export_vehicles_csv(
    db: Session = Depends(get_db),
    _actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> Response:
    vehicles = db.scalars(select(Vehicle).options(joinedload(Vehicle.customer)).order_by(Vehicle.id)).all()
    csv_text = build_csv(
        ["ID", "Registration", "VIN", "Make", "Model", "Year", "Fuel", "Odometer (km)", "Status", "Owner"],
        [
            [v.id, v.registration_number, v.vin, v.make, v.model, v.year, v.fuel_type.value, v.odometer_km, v.status.value, v.customer.full_name if v.customer else ""]
            for v in vehicles
        ],
    )
    return Response(content=csv_text, media_type="text/csv", headers={"Content-Disposition": "attachment; filename=vehicles.csv"})


@router.get("", response_model=PaginatedResponse[VehicleRead])
def list_vehicles(
    search: str | None = Query(default=None),
    fuel_type: FuelType | None = Query(default=None),
    vehicle_status: VehicleStatus | None = Query(default=None, alias="status"),
    customer_id: int | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=24, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PaginatedResponse[VehicleRead]:
    stmt = select(Vehicle).options(joinedload(Vehicle.customer))
    if current_user.role == UserRole.CUSTOMER:
        stmt = stmt.join(Customer).where(Customer.user_id == current_user.id)
    if customer_id:
        stmt = stmt.where(Vehicle.customer_id == customer_id)
    if fuel_type:
        stmt = stmt.where(Vehicle.fuel_type == fuel_type)
    if vehicle_status:
        stmt = stmt.where(Vehicle.status == vehicle_status)
    if search:
        p = f"%{search.strip()}%"
        stmt = stmt.where(or_(Vehicle.registration_number.ilike(p), Vehicle.vin.ilike(p), Vehicle.make.ilike(p), Vehicle.model.ilike(p)))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Vehicle.created_at.desc()).offset((page - 1) * page_size).limit(page_size)).all()
    return PaginatedResponse(items=[_serialize_vehicle(db, v) for v in rows], total=total, page=page, page_size=page_size)


@router.get("/{vehicle_id}", response_model=VehicleRead)
def get_vehicle(
    vehicle_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> VehicleRead:
    vehicle = db.scalar(select(Vehicle).options(joinedload(Vehicle.customer)).where(Vehicle.id == vehicle_id))
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    if current_user.role == UserRole.CUSTOMER and (not vehicle.customer or vehicle.customer.user_id != current_user.id):
        raise ForbiddenError("You can only view your own vehicles.")
    return _serialize_vehicle(db, vehicle)


@router.post("", response_model=VehicleRead, status_code=status.HTTP_201_CREATED)
def create_vehicle(
    payload: VehicleCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> VehicleRead:
    if not db.get(Customer, payload.customer_id):
        raise NotFoundError("Referenced customer does not exist.")
    if db.scalar(select(Vehicle.id).where(Vehicle.registration_number == payload.registration_number)):
        raise ConflictError(f"Vehicle with plate {payload.registration_number} already exists.")
    if db.scalar(select(Vehicle.id).where(Vehicle.vin == payload.vin)):
        raise ConflictError(f"Vehicle with VIN {payload.vin} already exists.")
    vehicle = Vehicle(**payload.model_dump())
    db.add(vehicle)
    db.flush()
    log_action(db, action="vehicle.create", entity_type="vehicle", entity_id=vehicle.id, summary=f"Registered {vehicle.registration_number} ({vehicle.make} {vehicle.model})", actor=actor)
    db.commit()
    db.refresh(vehicle)
    return _serialize_vehicle(db, vehicle)


@router.patch("/{vehicle_id}", response_model=VehicleRead)
def update_vehicle(
    vehicle_id: int,
    payload: VehicleUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR)),
) -> VehicleRead:
    vehicle = db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "registration_number" in updates and updates["registration_number"]:
        plate = updates["registration_number"].strip().upper()
        if db.scalar(select(Vehicle.id).where(Vehicle.registration_number == plate, Vehicle.id != vehicle.id)):
            raise ConflictError(f"Registration number {plate} is already in use.")
        updates["registration_number"] = plate
    for field, value in updates.items():
        setattr(vehicle, field, value)
    log_action(db, action="vehicle.update", entity_type="vehicle", entity_id=vehicle.id, summary=f"Updated vehicle {vehicle.registration_number}", actor=actor)
    db.commit()
    db.refresh(vehicle)
    return _serialize_vehicle(db, vehicle)


@router.patch("/{vehicle_id}/odometer", response_model=VehicleRead)
def update_odometer(
    vehicle_id: int,
    payload: OdometerUpdateRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR, UserRole.MECHANIC)),
) -> VehicleRead:
    vehicle = db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    if payload.odometer_km < vehicle.odometer_km:
        raise BusinessRuleError(f"New odometer ({payload.odometer_km} km) cannot be lower than current reading ({vehicle.odometer_km} km).")
    vehicle.odometer_km = payload.odometer_km
    log_action(db, action="vehicle.odometer", entity_type="vehicle", entity_id=vehicle.id, summary=f"Updated {vehicle.registration_number} odometer to {payload.odometer_km} km", actor=actor)
    db.commit()
    db.refresh(vehicle)
    return _serialize_vehicle(db, vehicle)


@router.delete("/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(
    vehicle_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_roles(UserRole.ADMIN)),
) -> None:
    vehicle = db.get(Vehicle, vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    log_action(db, action="vehicle.delete", entity_type="vehicle", entity_id=vehicle.id, summary=f"Removed vehicle {vehicle.registration_number}", actor=actor)
    db.delete(vehicle)
    db.commit()
