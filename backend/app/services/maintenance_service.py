from datetime import date, timedelta

from app.models.maintenance import MaintenanceSchedule


def compute_next_due(
    *,
    last_service_date: date | None,
    last_service_km: int,
    interval_days: int | None,
    interval_km: int | None,
) -> tuple[date | None, int | None]:
    """Calculate next due date and odometer reading from interval rules."""
    next_due_date = None
    if last_service_date and interval_days:
        next_due_date = last_service_date + timedelta(days=interval_days)
    elif interval_days:
        next_due_date = date.today() + timedelta(days=interval_days)

    next_due_km = (last_service_km + interval_km) if interval_km else None
    return next_due_date, next_due_km


def evaluate_due_state(schedule: MaintenanceSchedule, current_odometer_km: int, today: date | None = None) -> str:
    """Classify a maintenance schedule as upcoming, due, or overdue."""
    ref = today or date.today()
    if schedule.next_due_date and schedule.next_due_date < ref:
        return "overdue"
    if schedule.next_due_km is not None and current_odometer_km >= schedule.next_due_km:
        return "overdue"

    if schedule.next_due_date and schedule.next_due_date <= ref + timedelta(days=14):
        return "due"
    if schedule.next_due_km is not None and current_odometer_km >= schedule.next_due_km - 500:
        return "due"
    return "upcoming"
