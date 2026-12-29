from fastapi.testclient import TestClient


def test_invoice_gst_payment_and_dashboard_summary(
    client: TestClient,
    admin_headers: dict[str, str],
    sample_customer_vehicle,
):
    cust, veh = sample_customer_vehicle
    wo = client.post("/api/v1/work-orders", headers=admin_headers, json={
        "customer_id": cust.id, "vehicle_id": veh.id, "complaint": "Brake overhaul & fluids"
    }).json()
    client.post(f"/api/v1/work-orders/{wo['id']}/items", headers=admin_headers, json={
        "item_type": "service", "description": "Labor Charge", "quantity": 1, "unit_price": 1000
    })

    inv = client.post("/api/v1/invoices", headers=admin_headers, json={
        "work_order_id": wo["id"], "discount_amount": 0, "gst_rate": 18
    })
    assert inv.status_code == 201
    inv_data = inv.json()
    assert inv_data["cgst_amount"] == 90.0
    assert inv_data["sgst_amount"] == 90.0
    assert inv_data["total_amount"] == 1180.0
    assert inv_data["status"] == "unpaid"

    p1 = client.post(f"/api/v1/invoices/{inv_data['id']}/payments", headers=admin_headers, json={
        "amount": 500, "method": "upi", "reference_number": "UPI123"
    })
    assert p1.status_code == 201
    assert p1.json()["status"] == "partial"

    p2 = client.post(f"/api/v1/invoices/{inv_data['id']}/payments", headers=admin_headers, json={
        "amount": 680, "method": "card"
    })
    assert p2.status_code == 201
    assert p2.json()["status"] == "paid"

    printable = client.get(f"/api/v1/invoices/{inv_data['id']}/print", headers=admin_headers)
    assert printable.status_code == 200
    assert printable.json()["company_gstin"]

    dash = client.get("/api/v1/analytics/dashboard", headers=admin_headers)
    assert dash.status_code == 200
    assert dash.json()["total_revenue"] == 1180.0
    assert dash.json()["outstanding_balance"] == 0.0
