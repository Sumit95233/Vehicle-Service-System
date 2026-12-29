from fastapi.testclient import TestClient


def test_parts_stock_adjustment_and_low_stock_filter(client: TestClient, admin_headers: dict[str, str]):
    res = client.post("/api/v1/parts", headers=admin_headers, json={
        "sku": "oil-001", "name": "Engine Oil 4L", "category": "Lubricants",
        "unit_cost": 1500, "unit_price": 2200, "quantity_in_stock": 6, "reorder_level": 5
    })
    assert res.status_code == 201
    part_id = res.json()["id"]
    assert res.json()["is_low_stock"] is False

    neg = client.post(f"/api/v1/parts/{part_id}/adjust", headers=admin_headers, json={"delta": -10, "reason": "Test overdraw"})
    assert neg.status_code == 422

    adj = client.post(f"/api/v1/parts/{part_id}/adjust", headers=admin_headers, json={"delta": -2, "reason": "Counter sale"})
    assert adj.status_code == 200
    assert adj.json()["quantity_in_stock"] == 4
    assert adj.json()["is_low_stock"] is True

    low = client.get("/api/v1/parts?low_stock_only=true", headers=admin_headers)
    assert low.status_code == 200
    assert len(low.json()) == 1
