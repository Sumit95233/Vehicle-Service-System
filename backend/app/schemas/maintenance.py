from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.maintenance import ReminderStatus


class MaintenanceScheduleCreate(BaseModel):
    vehicle_id: int = Field(gt=0)
    service_name: str = Field(min_length=2, max_length=120)
    interval_km: int | None = Field(default=None, gt=0)
    interval_days: int | None = Field(default=None, gt=0)
    last_service_date: date | None = None
    last_service_km: int = Field(default=0, ge=0)
    notes: str | None = None


class MaintenanceScheduleUpdate(BaseModel):
    service_name: str | None = Field(default=None, min_length=2, max_length=120)
    interval_km: int | None = Field(default=None, gt=0)
    interval_days: int | None = Field(default=None, gt=0)
    last_service_date: date | None = None
    last_service_km: int | None = Field(default=None, ge=0)
    is_active: bool | None = None
    notes: str | None = None


class MaintenanceScheduleRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_id: int
    service_name: str
    interval_km: int | None = None
    interval_days: int | None = None
    last_service_date: date | None = None
    last_service_km: int
    next_due_date: date | None = None
    next_due_km: int | None = None
    is_active: bool
    notes: str | None = None
    vehicle_plate: str | None = None
    vehicle_label: str | None = None
    current_odometer_km: int | None = None
    due_state: str = "upcoming"


class ServiceReminderCreate(BaseModel):
    vehicle_id: int = Field(gt=0)
    schedule_id: int | None = None
    title: str = Field(min_length=2, max_length=140)
    due_date: date
    message: str | None = None


class ServiceReminderStatusUpdate(BaseModel):
    status: ReminderStatus


class ServiceReminderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_id: int
    schedule_id: int | None = None
    title: str
    due_date: date
    status: ReminderStatus
    message: str | None = None
    created_at: datetime
    vehicle_plate: str | None = None
