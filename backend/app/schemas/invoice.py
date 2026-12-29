from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.invoice import InvoiceStatus, PaymentMethod
from app.schemas.work_order import WorkOrderItemRead


class InvoiceCreate(BaseModel):
    work_order_id: int = Field(gt=0)
    discount_amount: float = Field(default=0.0, ge=0)
    gst_rate: float = Field(default=18.0, ge=0, le=28)
    due_date: date | None = None
    notes: str | None = None


class PaymentCreate(BaseModel):
    amount: float = Field(gt=0)
    method: PaymentMethod = PaymentMethod.UPI
    reference_number: str | None = Field(default=None, max_length=80)
    notes: str | None = None


class PaymentRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_id: int
    amount: float
    method: PaymentMethod
    reference_number: str | None = None
    notes: str | None = None
    paid_at: datetime


class InvoiceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_number: str
    work_order_id: int
    customer_id: int
    subtotal_labor: float
    subtotal_parts: float
    discount_amount: float
    taxable_amount: float
    gst_rate: float
    cgst_amount: float
    sgst_amount: float
    total_amount: float
    amount_paid: float
    balance_due: float = 0.0
    status: InvoiceStatus
    issued_date: date
    due_date: date | None = None
    notes: str | None = None
    created_at: datetime

    customer_name: str | None = None
    customer_phone: str | None = None
    customer_email: str | None = None
    customer_address: str | None = None
    customer_gst: str | None = None
    order_number: str | None = None
    vehicle_label: str | None = None
    registration_number: str | None = None
    payments: list[PaymentRead] = []


class InvoicePrintPayload(BaseModel):
    invoice: InvoiceRead
    items: list[WorkOrderItemRead]
    company_name: str
    company_gstin: str
    company_address: str
    company_phone: str
    company_email: str
