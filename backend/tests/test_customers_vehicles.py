from fastapi.testclient import TestClient


def test_customer_and_vehicle_crud_flow(client: TestClient, admin_headers: dict[str, str]):
    c_res = client.post("/api/v1/customers", headers=admin_headers, json={
        "full_name": "Dev Patel", "email": "dev@example.in", "phone": "+91 98111 22334", "city": "Ahmedabad"
    })
    assert c_res.status_code == 201
    cid = c_res.json()["id"]

    dup = client.post("/api/v1/customers", headers=admin_headers, json={
        "full_name": "Dup", "email": "dev@example.in", "phone": "+91 98111 22335"
    })
    assert dup.status_code == 409

    v_res = client.post("/api/v1/vehicles", headers=admin_headers, json={
        "customer_id": cid, "registration_number": "gj-01-ab-1234", "vin": "vinabc12345678",
        "make": "Hyundai", "model": "i20", "year": 2023, "fuel_type": "petrol", "odometer_km": 15000
    })
    assert v_res.status_code == 201
    vid = v_res.json()["id"]
    assert v_res.json()["registration_number"] == "GJ-01-AB-1234"

    bad_odo = client.patch(f"/api/v1/vehicles/{vid}/odometer", headers=admin_headers, json={"odometer_km": 14000})
    assert bad_odo.status_code == 422

    ok_odo = client.patch(f"/api/v1/vehicles/{vid}/odometer", headers=admin_headers, json={"odometer_km": 16200})
    assert ok_odo.status_code == 200
    assert ok_odo.json()["odometer_km"] == 16200

    export = client.get("/api/v1/vehicles/export/csv", headers=admin_headers)
    assert export.status_code == 200
    assert "GJ-01-AB-1234" in export.text
