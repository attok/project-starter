def test_health_returns_ok(client):
    """TC-health-1: GET /api/health returns ok."""
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok"}
