from datetime import datetime
from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field

T = TypeVar("T")


class PaginatedResponse(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


class CustomerBase(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=30)
    address: str | None = None
    city: str | None = Field(default=None, max_length=80)
    gst_number: str | None = Field(default=None, max_length=20)
    notes: str | None = None


class CustomerCreate(CustomerBase):
    loyalty_points: int = Field(default=0, ge=0)


class CustomerUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, min_length=7, max_length=30)
    address: str | None = None
    city: str | None = Field(default=None, max_length=80)
    gst_number: str | None = Field(default=None, max_length=20)
    loyalty_points: int | None = Field(default=None, ge=0)
    notes: str | None = None


class CustomerRead(CustomerBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None = None
    loyalty_points: int
    created_at: datetime
    vehicle_count: int = 0
    open_orders: int = 0
