from fastapi.testclient import TestClient

from app.models import Customer, UserRole, Vehicle
from tests.conftest import auth_headers, make_user


def test_customer_dashboard_is_scoped_to_own_records(
    client: TestClient,
    admin_headers: dict[str, str],
    db_cluster,
    sample_customer_vehicle,
):
    cust1, veh1 = sample_customer_vehicle
    wo1 = client.post("/api/v1/work-orders", headers=admin_headers, json={
        "customer_id": cust1.id, "vehicle_id": veh1.id, "complaint": "Annual service for customer 1"
    }).json()
    client.post(f"/api/v1/work-orders/{wo1['id']}/items", headers=admin_headers, json={
        "item_type": "service", "description": "General Service", "quantity": 1, "unit_price": 5000
    })
    client.post("/api/v1/invoices", headers=admin_headers, json={
        "work_order_id": wo1["id"], "discount_amount": 0, "gst_rate": 18
    })

    cust2_user = make_user(db_cluster["identity"], "cust2@test.in", UserRole.CUSTOMER, "Second Owner")
    cust2 = Customer(user_id=cust2_user.id, full_name="Second Owner", email="cust2@test.in", phone="9999999992")
    db_cluster["identity"].add(cust2)
    db_cluster["identity"].commit()
    db_cluster["identity"].refresh(cust2)

    veh2 = Vehicle(
        customer_id=cust2.id, registration_number="DL-01-XY-9999", vin="VINSECOND00000002",
        make="Tata", model="Nexon EV", year=2025, odometer_km=1200,
    )
    db_cluster["fleet"].add(veh2)
    db_cluster["fleet"].commit()

    admin_dash = client.get("/api/v1/analytics/dashboard", headers=admin_headers).json()
    assert admin_dash["total_revenue"] == 5900.0
    assert admin_dash["total_customers"] == 2
    assert admin_dash["total_vehicles"] == 2

    c2_dash = client.get("/api/v1/analytics/dashboard", headers=auth_headers(cust2_user)).json()
    assert c2_dash["total_revenue"] == 0.0
    assert c2_dash["total_vehicles"] == 1
    assert c2_dash["active_work_orders"] == 0
    assert c2_dash["mechanic_workload"] == []


def test_bay_reassignment_releases_previous_bay_and_invoice_locks_items(
    client: TestClient,
    admin_headers: dict[str, str],
    sample_customer_vehicle,
):
    cust, veh = sample_customer_vehicle
    bay_a = client.post("/api/v1/bays", headers=admin_headers, json={
        "code": "BAY-A", "name": "Lift Alpha", "bay_type": "general"
    }).json()
    bay_b = client.post("/api/v1/bays", headers=admin_headers, json={
        "code": "BAY-B", "name": "Lift Beta", "bay_type": "general"
    }).json()

    wo = client.post("/api/v1/work-orders", headers=admin_headers, json={
        "customer_id": cust.id, "vehicle_id": veh.id, "bay_id": bay_a["id"], "complaint": "Clutch check"
    }).json()
    client.patch(f"/api/v1/work-orders/{wo['id']}/status", headers=admin_headers, json={"status": "in_progress"})
    bays_mid = {b["code"]: b["status"] for b in client.get("/api/v1/bays", headers=admin_headers).json()}
    assert bays_mid["BAY-A"] == "occupied"
    assert bays_mid["BAY-B"] == "available"

    client.patch(f"/api/v1/work-orders/{wo['id']}", headers=admin_headers, json={"bay_id": bay_b["id"]})
    bays_after = {b["code"]: b["status"] for b in client.get("/api/v1/bays", headers=admin_headers).json()}
    assert bays_after["BAY-A"] == "available"
    assert bays_after["BAY-B"] == "occupied"

    found_plate = client.get(f"/api/v1/work-orders?search={veh.registration_number}", headers=admin_headers).json()
    assert len(found_plate) == 1
    found_cust = client.get(f"/api/v1/work-orders?search={cust.full_name.split()[0]}", headers=admin_headers).json()
    assert len(found_cust) == 1

    item_res = client.post(f"/api/v1/work-orders/{wo['id']}/items", headers=admin_headers, json={
        "item_type": "service", "description": "Clutch Inspection", "quantity": 1, "unit_price": 1500
    }).json()
    item_id = item_res["items"][0]["id"]
    inv = client.post("/api/v1/invoices", headers=admin_headers, json={
        "work_order_id": wo["id"], "discount_amount": 0, "gst_rate": 18
    }).json()

    wo_after = client.get(f"/api/v1/work-orders/{wo['id']}", headers=admin_headers).json()
    assert wo_after["has_invoice"] is True
    assert wo_after["invoice_id"] == inv["id"]

    blocked_add = client.post(f"/api/v1/work-orders/{wo['id']}/items", headers=admin_headers, json={
        "item_type": "service", "description": "Late item", "quantity": 1, "unit_price": 500
    })
    assert blocked_add.status_code == 422

    blocked_del = client.delete(f"/api/v1/work-orders/{wo['id']}/items/{item_id}", headers=admin_headers)
    assert blocked_del.status_code == 422

    inv_search = client.get(f"/api/v1/invoices?search={veh.registration_number}", headers=admin_headers).json()
    assert len(inv_search) == 1


def test_parts_csv_export(client: TestClient, admin_headers: dict[str, str]):
    client.post("/api/v1/parts", headers=admin_headers, json={
        "sku": "BRK-CER-01", "name": "Carbon Brake Pad", "category": "Brakes",
        "unit_cost": 4000, "unit_price": 5500, "quantity_in_stock": 2, "reorder_level": 4
    })
    res = client.get("/api/v1/parts/export/csv", headers=admin_headers)
    assert res.status_code == 200
    assert "text/csv" in res.headers["content-type"]
    assert "BRK-CER-01" in res.text
    assert "YES" in res.text
