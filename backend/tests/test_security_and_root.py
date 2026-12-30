from fastapi.testclient import TestClient

from app.models import UserRole
from tests.conftest import auth_headers, make_user


def test_root_metadata_and_security_headers(client: TestClient):
    res = client.get("/")
    assert res.status_code == 200
    body = res.json()
    assert "name" in body
    assert "version" in body
    assert body["docs"] == "/docs"
    assert body["health"] == "/api/v1/health"
    assert body["databases"] == "/api/v1/system/databases"

    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"
    assert res.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert res.headers.get("permissions-policy") == "camera=(), microphone=(), geolocation=()"
    assert float(res.headers.get("x-process-time-ms", "-1")) >= 0.0


def test_health_includes_security_headers(client: TestClient):
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"
    assert res.headers.get("x-content-type-options") == "nosniff"
    assert res.headers.get("x-frame-options") == "DENY"


def test_system_databases_requires_auth(client: TestClient):
    res = client.get("/api/v1/system/databases")
    assert res.status_code == 401


def test_system_databases_blocks_customer_role(client: TestClient, db_cluster):
    customer = make_user(db_cluster["identity"], "cust@test.in", UserRole.CUSTOMER, "Customer")
    res = client.get("/api/v1/system/databases", headers=auth_headers(customer))
    assert res.status_code == 403