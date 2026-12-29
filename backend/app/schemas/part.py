from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class PartBase(BaseModel):
    sku: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=140)
    category: str = Field(min_length=2, max_length=60)
    brand: str | None = Field(default=None, max_length=60)
    supplier: str | None = Field(default=None, max_length=100)
    unit_cost: float = Field(ge=0)
    unit_price: float = Field(ge=0)
    quantity_in_stock: int = Field(default=0, ge=0)
    reorder_level: int = Field(default=5, ge=0)
    bin_location: str | None = Field(default=None, max_length=30)
    is_active: bool = True


class PartCreate(PartBase):
    pass


class PartUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=140)
    category: str | None = Field(default=None, min_length=2, max_length=60)
    brand: str | None = Field(default=None, max_length=60)
    supplier: str | None = Field(default=None, max_length=100)
    unit_cost: float | None = Field(default=None, ge=0)
    unit_price: float | None = Field(default=None, ge=0)
    reorder_level: int | None = Field(default=None, ge=0)
    bin_location: str | None = Field(default=None, max_length=30)
    is_active: bool | None = None


class StockAdjustmentRequest(BaseModel):
    delta: int = Field(description="Positive to restock, negative to deduct")
    reason: str = Field(default="Manual stock adjustment", min_length=3, max_length=200)


class PartRead(PartBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_low_stock: bool
    updated_at: datetime
