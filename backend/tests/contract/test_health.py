"""Contract tests for health and root endpoints."""

import pytest
from fastapi.testclient import TestClient


def test_health_endpoint(test_client: TestClient):
    """Test /health endpoint returns expected structure."""
    response = test_client.get("/health")

    assert response.status_code == 200
    data = response.json()

    # Validate response structure
    assert "status" in data
    assert "service" in data
    assert data["status"] == "healthy"
    assert data["service"] == "summit-api"


def test_root_endpoint(test_client: TestClient):
    """Test / endpoint returns API info."""
    response = test_client.get("/")

    assert response.status_code == 200
    data = response.json()

    # Validate response structure
    assert "name" in data
    assert "version" in data
    assert data["name"] == "Summit API"
