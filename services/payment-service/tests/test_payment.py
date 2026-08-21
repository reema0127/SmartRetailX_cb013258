"""
SmartRetailX Payment Service - Unit Tests
Tests /api/v1/payments, 2PC prepare, commit, rollback, and healthcheck.
"""
import sys
import os
import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import importlib.util

def get_payment_app():
    spec = importlib.util.spec_from_file_location("payment_main", os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "main.py")))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

@pytest.fixture
def payment_mod():
    return get_payment_app()

@pytest.fixture
def mock_events_client(payment_mod):
    with patch.object(payment_mod, "events_client") as mock_client:
        mock_client.put_events.return_value = {"FailedEntryCount": 0, "Entries": [{"EventId": "mock-tx-123"}]}
        yield mock_client

@pytest.fixture
def client(payment_mod, mock_events_client):
    with TestClient(payment_mod.app) as tc:
        yield tc

def test_payment_healthcheck(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "healthy", "service": "payment-service"}

def test_create_payment_v1(client, mock_events_client):
    payload = {
        "order_id": "ORD-12345",
        "amount": 49.99,
        "currency": "USD",
        "payment_method": "Credit Card"
    }
    res = client.post("/api/v1/payments", json=payload)
    assert res.status_code == 201
    data = res.json()
    assert data["status"] == "success"
    assert "transaction_id" in data
    mock_events_client.put_events.assert_called_once()

def test_2pc_transaction_lifecycle(client):
    tx_id = "tx-test-2pc-999"
    
    # 1. Prepare
    prep_res = client.post("/api/v1/payments/prepare", json={
        "transaction_id": tx_id,
        "order_id": "ORD-777",
        "amount": 150.0
    })
    assert prep_res.status_code == 200
    assert prep_res.json()["vote"] == "VOTE_COMMIT"

    # 2. Commit
    commit_res = client.post("/api/v1/payments/commit", json={"transaction_id": tx_id})
    assert commit_res.status_code == 200
    assert commit_res.json()["status"] == "COMMITTED"

def test_2pc_rollback_lifecycle(client):
    tx_id = "tx-test-2pc-rollback"
    
    # 1. Prepare
    client.post("/api/v1/payments/prepare", json={
        "transaction_id": tx_id,
        "order_id": "ORD-888",
        "amount": 25.0
    })

    # 2. Rollback
    rollback_res = client.post("/api/v1/payments/rollback", json={"transaction_id": tx_id})
    assert rollback_res.status_code == 200
    assert rollback_res.json()["status"] == "ROLLED_BACK"
