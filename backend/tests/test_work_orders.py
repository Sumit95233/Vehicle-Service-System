from fastapi.testclient import TestClient


def test_work_order_lifecycle_and_part_deduction(
    client: TestClient,
    admin_headers: dict[str, str],
    mechanic_user,
    sample_customer_vehicle,
):
    cust, veh = sample_customer_vehicle
    part = client.post("/api/v1/parts", headers=admin_headers, json={
        "sku": "FLT-900", "name": "Air Filter", "category": "Filters",
        "unit_cost": 300, "unit_price": 500, "quantity_in_stock": 10, "reorder_level": 2
    }).json()
    svc = client.post("/api/v1/services", headers=admin_headers, json={
        "code": "SVC-100", "name": "Periodic Service", "category": "Maintenance",
        "base_price": 2000, "estimated_hours": 2.0
    }).json()

    wo = client.post("/api/v1/work-orders", headers=admin_headers, json={
        "customer_id": cust.id, "vehicle_id": veh.id, "mechanic_id": mechanic_user.id,
        "priority": "high", "complaint": "Scheduled 10k service and rattle noise"
    }).json()
    wo_id = wo["id"]
    assert wo["status"] == "pending"

    invalid = client.patch(f"/api/v1/work-orders/{wo_id}/status", headers=admin_headers, json={"status": "delivered"})
    assert invalid.status_code == 422

    in_prog = client.patch(f"/api/v1/work-orders/{wo_id}/status", headers=admin_headers, json={"status": "in_progress"})
    assert in_prog.status_code == 200

    add_svc = client.post(f"/api/v1/work-orders/{wo_id}/items", headers=admin_headers, json={"item_type": "service", "service_id": svc["id"], "quantity": 1})
    assert add_svc.status_code == 201
    add_part = client.post(f"/api/v1/work-orders/{wo_id}/items", headers=admin_headers, json={"item_type": "part", "part_id": part["id"], "quantity": 2})
    assert add_part.status_code == 201
    assert add_part.json()["estimated_total"] == 3000.0

    updated_part = client.get("/api/v1/parts", headers=admin_headers).json()[0]
    assert updated_part["quantity_in_stock"] == 8

    part_item_id = next(i["id"] for i in add_part.json()["items"] if i["item_type"] == "part")
    removed = client.delete(f"/api/v1/work-orders/{wo_id}/items/{part_item_id}", headers=admin_headers)
    assert removed.status_code == 200
    assert removed.json()["estimated_total"] == 2000.0
    assert client.get("/api/v1/parts", headers=admin_headers).json()[0]["quantity_in_stock"] == 10
