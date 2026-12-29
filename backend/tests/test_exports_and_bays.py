from fastapi.testclient import TestClient


def test_bay_occupancy_sync_and_csv_exports(
    client: TestClient,
    admin_headers: dict[str, str],
    sample_customer_vehicle,
):
    cust, veh = sample_customer_vehicle
    bay = client.post("/api/v1/bays", headers=admin_headers, json={
        "code": "bay-99", "name": "Test Lift", "bay_type": "general"
    }).json()
    assert bay["code"] == "BAY-99"
    assert bay["status"] == "available"

    wo = client.post("/api/v1/work-orders", headers=admin_headers, json={
        "customer_id": cust.id, "vehicle_id": veh.id, "bay_id": bay["id"],
        "complaint": "Full brake and suspension check"
    }).json()
    client.patch(f"/api/v1/work-orders/{wo['id']}/status", headers=admin_headers, json={"status": "in_progress"})

    bays_after = client.get("/api/v1/bays", headers=admin_headers).json()
    target = next(b for b in bays_after if b["id"] == bay["id"])
    assert target["status"] == "occupied"
    assert target["active_vehicle_plate"] == veh.registration_number

    client.post(f"/api/v1/work-orders/{wo['id']}/items", headers=admin_headers, json={
        "item_type": "service", "description": "Suspension Check", "quantity": 1, "unit_price": 800
    })
    client.post("/api/v1/invoices", headers=admin_headers, json={"work_order_id": wo["id"]})

    wo_csv = client.get("/api/v1/work-orders/export/csv", headers=admin_headers)
    inv_csv = client.get("/api/v1/invoices/export/csv", headers=admin_headers)
    assert wo_csv.status_code == 200 and wo["order_number"] in wo_csv.text
    assert inv_csv.status_code == 200 and "CGST" in inv_csv.text

    client.patch(f"/api/v1/work-orders/{wo['id']}/status", headers=admin_headers, json={"status": "completed"})
    bays_done = client.get("/api/v1/bays", headers=admin_headers).json()
    assert next(b for b in bays_done if b["id"] == bay["id"])["status"] == "available"
