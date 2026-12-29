from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class FuelLogCreate(BaseModel):
    vehicle_id: int = Field(gt=0)
    fill_date: date
    odometer_km: int = Field(ge=0)
    liters: float = Field(gt=0)
    total_cost: float = Field(gt=0)
    station: str | None = Field(default=None, max_length=100)
    full_tank: bool = True


class FuelLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    vehicle_id: int
    fill_date: date
    odometer_km: int
    liters: float
    total_cost: float
    station: str | None = None
    full_tank: bool
    created_at: datetime
    vehicle_plate: str | None = None
    cost_per_liter: float = 0.0
    km_per_liter: float | None = None


class AuditLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: int | None = None
    actor_email: str
    action: str
    entity_type: str
    entity_id: str | None = None
    summary: str
    created_at: datetime


class MonthlyRevenuePoint(BaseModel):
    month: str
    revenue: float
    collected: float
    invoices: int


class StatusCountPoint(BaseModel):
    status: str
    count: int


class TopServicePoint(BaseModel):
    name: str
    count: int
    revenue: float


class MechanicLoadPoint(BaseModel):
    mechanic_id: int
    name: str
    active_orders: int
    completed_orders: int


class DashboardSummary(BaseModel):
    total_customers: int
    total_vehicles: int
    active_work_orders: int
    completed_this_month: int
    low_stock_parts: int
    overdue_reminders: int
    available_bays: int
    total_bays: int
    total_revenue: float
    outstanding_balance: float
    avg_ticket_value: float
    revenue_trend: list[MonthlyRevenuePoint]
    order_status_breakdown: list[StatusCountPoint]
    top_services: list[TopServicePoint]
    mechanic_workload: list[MechanicLoadPoint]
    fuel_spend_total: float
