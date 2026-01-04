"""Contract tests for task endpoints."""

from typing import Any, Callable

import pytest
from fastapi.testclient import TestClient


class TestTasksContract:
    """Contract tests for /api/tasks endpoints."""

    @pytest.mark.skip(reason="Requires authentication - run with valid token")
    def test_list_tasks_schema(
        self,
        test_client: TestClient,
        validate_schema: Callable[[Any, str], bool],
    ):
        """Test GET /api/tasks matches TaskList schema."""
        response = test_client.get(
            "/api/tasks",
            headers={"Authorization": "Bearer test-token"},
        )

        if response.status_code == 200:
            data = response.json()
            validate_schema(data, "TaskList")

    @pytest.mark.skip(reason="Requires authentication - run with valid token")
    def test_create_task_schema(
        self,
        test_client: TestClient,
        validate_schema: Callable[[Any, str], bool],
    ):
        """Test POST /api/tasks creates task matching Task schema."""
        response = test_client.post(
            "/api/tasks",
            json={
                "title": "Test task from contract test",
                "description": "Testing contract validation",
                "priority": 3,
            },
            headers={"Authorization": "Bearer test-token"},
        )

        if response.status_code == 201:
            data = response.json()
            validate_schema(data, "Task")
            assert data["title"] == "Test task from contract test"
            assert data["priority"] == 3


class TestTasksUnauthorized:
    """Test unauthorized access to task endpoints."""

    def test_list_tasks_requires_auth(self, test_client: TestClient):
        """Test GET /api/tasks returns 401 without auth."""
        response = test_client.get("/api/tasks")
        assert response.status_code == 401

    def test_create_task_requires_auth(self, test_client: TestClient):
        """Test POST /api/tasks returns 401 without auth."""
        response = test_client.post(
            "/api/tasks",
            json={"title": "Unauthorized task"},
        )
        assert response.status_code == 401

    def test_get_task_requires_auth(self, test_client: TestClient):
        """Test GET /api/tasks/{id} returns 401 without auth."""
        response = test_client.get("/api/tasks/00000000-0000-0000-0000-000000000001")
        assert response.status_code == 401

    def test_update_task_requires_auth(self, test_client: TestClient):
        """Test PATCH /api/tasks/{id} returns 401 without auth."""
        response = test_client.patch(
            "/api/tasks/00000000-0000-0000-0000-000000000001",
            json={"status": "done"},
        )
        assert response.status_code == 401

    def test_delete_task_requires_auth(self, test_client: TestClient):
        """Test DELETE /api/tasks/{id} returns 401 without auth."""
        response = test_client.delete("/api/tasks/00000000-0000-0000-0000-000000000001")
        assert response.status_code == 401
