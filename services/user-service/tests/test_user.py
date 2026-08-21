import sys
import os
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app

client = TestClient(app)

def test_user_healthcheck():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "user-service"

def test_user_metrics_exposure():
    response = client.get("/metrics")
    assert response.status_code == 200
    assert "process_cpu_seconds_total" in response.text or "http_requests_total" in response.text or "python_info" in response.text

def test_get_customers_dev_fallback():
    response = client.get("/api/v1/users/customers")
    assert response.status_code == 200
    data = response.json()
    assert isinstance(data, list)
