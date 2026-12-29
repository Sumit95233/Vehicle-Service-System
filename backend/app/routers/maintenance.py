from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_fleet_db, get_identity_db, get_telemetry_db
from app.core.deps import get_current_user, require_roles
from app.core.exceptions import NotFoundError
from app.models.customer import Customer
from app.models.maintenance import MaintenanceSchedule, ReminderStatus, ServiceReminder
from app.models.user import User, UserRole
from app.models.vehicle import Vehicle
from app.schemas.maintenance import (
    MaintenanceScheduleCreate, MaintenanceScheduleRead, MaintenanceScheduleUpdate,
    ServiceReminderCreate, ServiceReminderRead, ServiceReminderStatusUpdate,
)
from app.services.audit import log_action
from app.services.maintenance_service import compute_next_due, evaluate_due_state

router = APIRouter(prefix="/maintenance", tags=["Maintenance"])


def _serialize_schedule(sch: MaintenanceSchedule) -> MaintenanceScheduleRead:
    data = MaintenanceScheduleRead.model_validate(sch)
    if sch.vehicle:
        data.vehicle_plate = sch.vehicle.registration_number
        data.vehicle_label = f"{sch.vehicle.make} {sch.vehicle.model}"
        data.current_odometer_km = sch.vehicle.odometer_km
        data.due_state = evaluate_due_state(sch, sch.vehicle.odometer_km)
    return data


@router.get("/schedules", response_model=list[MaintenanceScheduleRead])
def list_schedules(vehicle_id: int | None = Query(default=None), fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db), current_user: User = Depends(get_current_user)) -> list[MaintenanceScheduleRead]:
    stmt = select(MaintenanceSchedule).options(joinedload(MaintenanceSchedule.vehicle))
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return []
        stmt = stmt.join(Vehicle).where(Vehicle.customer_id == cust.id)
    if vehicle_id:
        stmt = stmt.where(MaintenanceSchedule.vehicle_id == vehicle_id)
    return [_serialize_schedule(r) for r in fleet_db.scalars(stmt.order_by(MaintenanceSchedule.next_due_date.asc())).all()]


@router.post("/schedules", response_model=MaintenanceScheduleRead, status_code=status.HTTP_201_CREATED)
def create_schedule(payload: MaintenanceScheduleCreate, fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> MaintenanceScheduleRead:
    vehicle = fleet_db.get(Vehicle, payload.vehicle_id)
    if not vehicle:
        raise NotFoundError("Vehicle not found.")
    next_dt, next_km = compute_next_due(last_service_date=payload.last_service_date, last_service_km=payload.last_service_km or vehicle.odometer_km, interval_days=payload.interval_days, interval_km=payload.interval_km)
    sch = MaintenanceSchedule(**payload.model_dump(), next_due_date=next_dt, next_due_km=next_km)
    fleet_db.add(sch)
    fleet_db.commit()
    log_action(telemetry_db, action="maintenance.create", entity_type="maintenance_schedule", entity_id=sch.id, summary=f"Scheduled '{sch.service_name}' for {vehicle.registration_number}", actor=actor)
    return _serialize_schedule(fleet_db.scalar(select(MaintenanceSchedule).options(joinedload(MaintenanceSchedule.vehicle)).where(MaintenanceSchedule.id == sch.id)))


@router.patch("/schedules/{schedule_id}", response_model=MaintenanceScheduleRead)
def update_schedule(schedule_id: int, payload: MaintenanceScheduleUpdate, fleet_db: Session = Depends(get_fleet_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> MaintenanceScheduleRead:
    sch = fleet_db.scalar(select(MaintenanceSchedule).options(joinedload(MaintenanceSchedule.vehicle)).where(MaintenanceSchedule.id == schedule_id))
    if not sch:
        raise NotFoundError("Schedule not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(sch, field, value)
    sch.next_due_date, sch.next_due_km = compute_next_due(last_service_date=sch.last_service_date, last_service_km=sch.last_service_km, interval_days=sch.interval_days, interval_km=sch.interval_km)
    fleet_db.commit()
    fleet_db.refresh(sch)
    return _serialize_schedule(sch)


@router.get("/reminders", response_model=list[ServiceReminderRead])
def list_reminders(reminder_status: ReminderStatus | None = Query(default=None, alias="status"), fleet_db: Session = Depends(get_fleet_db), identity_db: Session = Depends(get_identity_db), current_user: User = Depends(get_current_user)) -> list[ServiceReminderRead]:
    stmt = select(ServiceReminder).options(joinedload(ServiceReminder.vehicle))
    if current_user.role == UserRole.CUSTOMER:
        cust = identity_db.scalar(select(Customer).where(Customer.user_id == current_user.id))
        if not cust:
            return []
        stmt = stmt.join(Vehicle).where(Vehicle.customer_id == cust.id)
    if reminder_status:
        stmt = stmt.where(ServiceReminder.status == reminder_status)
    result: list[ServiceReminderRead] = []
    for r in fleet_db.scalars(stmt.order_by(ServiceReminder.due_date.asc())).all():
        item = ServiceReminderRead.model_validate(r)
        item.vehicle_plate = r.vehicle.registration_number if r.vehicle else None
        result.append(item)
    return result


@router.post("/reminders", response_model=ServiceReminderRead, status_code=status.HTTP_201_CREATED)
def create_reminder(payload: ServiceReminderCreate, fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> ServiceReminderRead:
    veh = fleet_db.get(Vehicle, payload.vehicle_id)
    if not veh:
        raise NotFoundError("Vehicle not found.")
    rem = ServiceReminder(**payload.model_dump(), status=ReminderStatus.UPCOMING)
    fleet_db.add(rem)
    fleet_db.commit()
    fleet_db.refresh(rem)
    log_action(telemetry_db, action="reminder.create", entity_type="service_reminder", entity_id=rem.id, summary=f"Created reminder '{rem.title}'", actor=actor)
    data = ServiceReminderRead.model_validate(rem)
    data.vehicle_plate = veh.registration_number
    return data


@router.patch("/reminders/{reminder_id}/status", response_model=ServiceReminderRead)
def update_reminder_status(reminder_id: int, payload: ServiceReminderStatusUpdate, fleet_db: Session = Depends(get_fleet_db), telemetry_db: Session = Depends(get_telemetry_db), actor: User = Depends(require_roles(UserRole.ADMIN, UserRole.ADVISOR))) -> ServiceReminderRead:
    rem = fleet_db.get(ServiceReminder, reminder_id)
    if not rem:
        raise NotFoundError("Reminder not found.")
    rem.status = payload.status
    fleet_db.commit()
    fleet_db.refresh(rem)
    log_action(telemetry_db, action="reminder.status", entity_type="service_reminder", entity_id=rem.id, summary=f"Marked reminder '{rem.title}' as {payload.status.value}", actor=actor)
    veh = fleet_db.get(Vehicle, rem.vehicle_id)
    data = ServiceReminderRead.model_validate(rem)
    data.vehicle_plate = veh.registration_number if veh else None
    return data
