from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.work_order import WorkOrderItemType, WorkOrderPriority, WorkOrderStatus


class WorkOrderItemCreate(BaseModel):
    item_type: WorkOrderItemType
    service_id: int | None = None
    part_id: int | None = None
    description: str | None = Field(default=None, max_length=200)
    quantity: float = Field(default=1.0, gt=0)
    unit_price: float | None = Field(default=None, ge=0)


class WorkOrderItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    work_order_id: int
    item_type: WorkOrderItemType
    service_id: int | None = None
    part_id: int | None = None
    description: str
    quantity: float
    unit_price: float
    line_total: float


class WorkOrderCreate(BaseModel):
    customer_id: int = Field(gt=0)
    vehicle_id: int = Field(gt=0)
    mechanic_id: int | None = None
    bay_id: int | None = None
    priority: WorkOrderPriority = WorkOrderPriority.NORMAL
    odometer_in_km: int | None = Field(default=None, ge=0)
    complaint: str = Field(min_length=4, max_length=1000)
    diagnosis: str | None = None
    internal_notes: str | None = None
    promised_date: date | None = None


class WorkOrderUpdate(BaseModel):
    mechanic_id: int | None = None
    bay_id: int | None = None
    priority: WorkOrderPriority | None = None
    complaint: str | None = Field(default=None, min_length=4, max_length=1000)
    diagnosis: str | None = None
    internal_notes: str | None = None
    promised_date: date | None = None


class WorkOrderStatusUpdate(BaseModel):
    status: WorkOrderStatus
    diagnosis: str | None = None


class WorkOrderRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    customer_id: int
    vehicle_id: int
    mechanic_id: int | None = None
    bay_id: int | None = None
    status: WorkOrderStatus
    priority: WorkOrderPriority
    odometer_in_km: int
    complaint: str
    diagnosis: str | None = None
    internal_notes: str | None = None
    promised_date: date | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    estimated_total: float
    created_at: datetime
    updated_at: datetime

    customer_name: str | None = None
    vehicle_label: str | None = None
    registration_number: str | None = None
    mechanic_name: str | None = None
    bay_code: str | None = None
    has_invoice: bool = False
    invoice_id: int | None = None
    items: list[WorkOrderItemRead] = []
