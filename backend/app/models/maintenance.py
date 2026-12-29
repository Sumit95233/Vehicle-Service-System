import enum
from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import FleetBase


class ReminderStatus(str, enum.Enum):
    UPCOMING = "upcoming"
    DUE = "due"
    OVERDUE = "overdue"
    COMPLETED = "completed"
    DISMISSED = "dismissed"


class MaintenanceSchedule(FleetBase):
    __tablename__ = "maintenance_schedules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True)
    service_name: Mapped[str] = mapped_column(String(120), nullable=False)
    interval_km: Mapped[int | None] = mapped_column(Integer, nullable=True)
    interval_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    last_service_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    last_service_km: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    next_due_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    next_due_km: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    vehicle = relationship("Vehicle", back_populates="maintenance_schedules")
    reminders = relationship("ServiceReminder", back_populates="schedule", cascade="all, delete-orphan")


class ServiceReminder(FleetBase):
    __tablename__ = "service_reminders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False, index=True)
    schedule_id: Mapped[int | None] = mapped_column(ForeignKey("maintenance_schedules.id", ondelete="SET NULL"), nullable=True)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    status: Mapped[ReminderStatus] = mapped_column(
        Enum(ReminderStatus, values_callable=lambda x: [e.value for e in x]),
        default=ReminderStatus.UPCOMING,
        nullable=False,
        index=True,
    )
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False
    )

    vehicle = relationship("Vehicle", back_populates="reminders")
    schedule = relationship("MaintenanceSchedule", back_populates="reminders")
