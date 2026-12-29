from pydantic import BaseModel, ConfigDict, Field

from app.models.service_bay import BayStatus


class ServiceCatalogBase(BaseModel):
    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=60)
    description: str | None = None
    base_price: float = Field(ge=0)
    estimated_hours: float = Field(default=1.0, gt=0)
    gst_rate: float = Field(default=18.0, ge=0, le=28)
    is_active: bool = True


class ServiceCatalogCreate(ServiceCatalogBase):
    pass


class ServiceCatalogUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    description: str | None = None
    base_price: float | None = Field(default=None, ge=0)
    estimated_hours: float | None = Field(default=None, gt=0)
    gst_rate: float | None = Field(default=None, ge=0, le=28)
    is_active: bool | None = None


class ServiceCatalogRead(ServiceCatalogBase):
    model_config = ConfigDict(from_attributes=True)
    id: int


class ServiceBayBase(BaseModel):
    code: str = Field(min_length=2, max_length=20)
    name: str = Field(min_length=2, max_length=80)
    bay_type: str = Field(default="general", max_length=40)
    status: BayStatus = BayStatus.AVAILABLE


class ServiceBayCreate(ServiceBayBase):
    pass


class ServiceBayUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=80)
    bay_type: str | None = Field(default=None, max_length=40)
    status: BayStatus | None = None


class ServiceBayRead(ServiceBayBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    active_order_number: str | None = None
    active_vehicle_plate: str | None = None
