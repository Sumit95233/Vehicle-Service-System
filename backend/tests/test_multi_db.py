from fastapi.testclient import TestClient


def test_five_domain_databases_online_and_isolated(client: TestClient, admin_headers: dict[str, str]):
    health = client.get("/api/v1/health")
    assert health.status_code == 200
    assert health.json()["databases_online"] == 5
    assert health.json()["databases_total"] == 5

    cluster = client.get("/api/v1/system/databases", headers=admin_headers)
    assert cluster.status_code == 200
    body = cluster.json()
    keys = {db["key"] for db in body["databases"]}
    assert keys == {"identity", "fleet", "workshop", "billing", "telemetry"}
    for db in body["databases"]:
        assert db["status"] == "online"
        assert db["table_count"] >= 1
