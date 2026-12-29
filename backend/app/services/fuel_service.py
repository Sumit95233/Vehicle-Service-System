from app.models.fuel_log import FuelLog


def enrich_fuel_logs(logs: list[FuelLog]) -> list[dict]:
    """Compute cost per liter and distance-based fuel efficiency (km/L) per vehicle."""
    sorted_logs = sorted(logs, key=lambda x: (x.vehicle_id, x.odometer_km, x.fill_date))
    prev_by_vehicle: dict[int, FuelLog] = {}
    efficiency_map: dict[int, float | None] = {}

    for entry in sorted_logs:
        prev = prev_by_vehicle.get(entry.vehicle_id)
        if prev and entry.full_tank and prev.full_tank and entry.odometer_km > prev.odometer_km and entry.liters > 0:
            distance = entry.odometer_km - prev.odometer_km
            efficiency_map[entry.id] = round(distance / entry.liters, 2)
        else:
            efficiency_map[entry.id] = None
        if entry.full_tank:
            prev_by_vehicle[entry.vehicle_id] = entry

    result: list[dict] = []
    for entry in logs:
        result.append(
            {
                "id": entry.id,
                "vehicle_id": entry.vehicle_id,
                "fill_date": entry.fill_date,
                "odometer_km": entry.odometer_km,
                "liters": entry.liters,
                "total_cost": entry.total_cost,
                "station": entry.station,
                "full_tank": entry.full_tank,
                "created_at": entry.created_at,
                "vehicle_plate": entry.vehicle.registration_number if entry.vehicle else None,
                "cost_per_liter": round(entry.total_cost / entry.liters, 2) if entry.liters > 0 else 0.0,
                "km_per_liter": efficiency_map.get(entry.id),
            }
        )
    return result
