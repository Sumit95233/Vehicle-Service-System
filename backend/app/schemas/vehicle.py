from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.vehicle import FuelType, VehicleStatus


class VehicleBase(BaseModel):
    customer_id: int = Field(gt=0)
    registration_number: str = Field(min_length=4, max_length=30)
    vin: str = Field(min_length=6, max_length=32)
    make: str = Field(min_length=2, max_length=60)
    model: str = Field(min_length=1, max_length=80)
    year: int = Field(ge=1980, le=2035)
    color: str | None = Field(default=None, max_length=40)
    fuel_type: FuelType = FuelType.PETROL
    transmission: str = Field(default="manual", max_length=30)
    odometer_km: int = Field(default=0, ge=0)
    insurance_expiry: date | None = None
    puc_expiry: date | None = None
    notes: str | None = None

    @field_validator("registration_number", "vin")
    @classmethod
    def normalize_uppercase(cls, value: str) -> str:
        return value.strip().upper()


class VehicleCreate(VehicleBase):
    status: VehicleStatus = VehicleStatus.ACTIVE


class VehicleUpdate(BaseModel):
    customer_id: int | None = Field(default=None, gt=0)
    registration_number: str | None = Field(default=None, min_length=4, max_length=30)
    make: str | None = Field(default=None, min_length=2, max_length=60)
    model: str | None = Field(default=None, min_length=1, max_length=80)
    year: int | None = Field(default=None, ge=1980, le=2035)
    color: str | None = Field(default=None, max_length=40)
    fuel_type: FuelType | None = None
    transmission: str | None = Field(default=None, max_length=30)
    odometer_km: int | None = Field(default=None, ge=0)
    status: VehicleStatus | None = None
    insurance_expiry: date | None = None
    puc_expiry: date | None = None
    notes: str | None = None


class OdometerUpdateRequest(BaseModel):
    odometer_km: int = Field(ge=0)


class VehicleRead(VehicleBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: VehicleStatus
    created_at: datetime
    customer_name: str | None = None
    service_count: int = 0
