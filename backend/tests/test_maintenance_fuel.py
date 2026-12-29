from datetime import date, timedelta

from fastapi.testclient import TestClient


def test_maintenance_schedules_and_fuel_efficiency(
    client: TestClient,
    admin_headers: dict[str, str],
    sample_customer_vehicle,
):
    _cust, veh = sample_customer_vehicle
    past = (date.today() - timedelta(days=200)).isoformat()
    sch = client.post("/api/v1/maintenance/schedules", headers=admin_headers, json={
        "vehicle_id": veh.id, "service_name": "Oil Change",
        "interval_km": 10000, "interval_days": 180, "last_service_date": past, "last_service_km": 2000
    })
    assert sch.status_code == 201
    assert sch.json()["due_state"] == "overdue"

    f1 = client.post("/api/v1/fuel-logs", headers=admin_headers, json={
        "vehicle_id": veh.id, "fill_date": (date.today() - timedelta(days=10)).isoformat(),
        "odometer_km": 12000, "liters": 30, "total_cost": 3000, "full_tank": True
    })
    assert f1.status_code == 201

    f2 = client.post("/api/v1/fuel-logs", headers=admin_headers, json={
        "vehicle_id": veh.id, "fill_date": date.today().isoformat(),
        "odometer_km": 12450, "liters": 30, "total_cost": 3150, "full_tank": True
    })
    assert f2.status_code == 201
    assert f2.json()["km_per_liter"] == 15.0
    assert f2.json()["cost_per_liter"] == 105.0
