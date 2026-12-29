from fastapi.testclient import TestClient


def test_health_endpoint(client: TestClient):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_register_login_and_me(client: TestClient):
    reg = client.post("/api/v1/auth/register", json={
        "full_name": "Kavya Singh",
        "email": "kavya@example.in",
        "phone": "+91 98765 43210",
        "password": "Password123!",
    })
    assert reg.status_code == 201
    token = reg.json()["access_token"]
    assert reg.json()["user"]["role"] == "customer"

    bad = client.post("/api/v1/auth/login", json={"email": "kavya@example.in", "password": "wrong"})
    assert bad.status_code == 401

    login = client.post("/api/v1/auth/login", json={"email": "kavya@example.in", "password": "Password123!"})
    assert login.status_code == 200

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "kavya@example.in"


def test_rbac_blocks_customer_from_admin_endpoint(client: TestClient):
    reg = client.post("/api/v1/auth/register", json={
        "full_name": "Riya Verma",
        "email": "riya@example.in",
        "password": "Password123!",
    })
    headers = {"Authorization": f"Bearer {reg.json()['access_token']}"}
    res = client.post("/api/v1/customers", headers=headers, json={
        "full_name": "Blocked", "email": "blocked@example.in", "phone": "9999999999"
    })
    assert res.status_code == 403
