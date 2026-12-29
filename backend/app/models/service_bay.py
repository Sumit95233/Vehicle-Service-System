import enum

from sqlalchemy import Enum, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import WorkshopBase


class BayStatus(str, enum.Enum):
    AVAILABLE = "available"
    OCCUPIED = "occupied"
    MAINTENANCE = "maintenance"


class ServiceBay(WorkshopBase):
    __tablename__ = "service_bays"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(20), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    bay_type: Mapped[str] = mapped_column(String(40), default="general", nullable=False)
    status: Mapped[BayStatus] = mapped_column(
        Enum(BayStatus, values_callable=lambda x: [e.value for e in x]),
        default=BayStatus.AVAILABLE,
        nullable=False,
        index=True,
    )

    work_orders = relationship("WorkOrder", back_populates="bay")
