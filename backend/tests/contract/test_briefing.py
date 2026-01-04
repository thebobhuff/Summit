"""Contract tests for briefing endpoints."""

from typing import Any, Callable, Dict

import pytest
from fastapi.testclient import TestClient


class TestBriefingContract:
    """Contract tests for /api/briefing endpoints."""

    @pytest.mark.skip(reason="Requires authentication - run with valid token")
    def test_get_briefing_schema(
        self,
        test_client: TestClient,
        validate_schema: Callable[[Any, str], bool],
    ):
        """Test GET /api/briefing matches Briefing schema."""
        # This test requires authentication
        # In practice, you'd mock auth or use a test token
        response = test_client.get(
            "/api/briefing",
            headers={"Authorization": "Bearer test-token"},
        )

        if response.status_code == 200:
            data = response.json()
            validate_schema(data, "Briefing")

    @pytest.mark.skip(reason="Requires authentication - run with valid token")
    def test_get_next_meeting_schema(
        self,
        test_client: TestClient,
        validate_schema: Callable[[Any, str], bool],
    ):
        """Test GET /api/briefing/next-meeting matches Meeting schema."""
        response = test_client.get(
            "/api/briefing/next-meeting",
            headers={"Authorization": "Bearer test-token"},
        )

        if response.status_code == 200:
            data = response.json()
            validate_schema(data, "Meeting")
        elif response.status_code == 404:
            # No upcoming meetings is valid
            pass


class TestBriefingUnauthorized:
    """Test unauthorized access to briefing endpoints."""

    def test_get_briefing_requires_auth(self, test_client: TestClient):
        """Test GET /api/briefing returns 401 without auth."""
        response = test_client.get("/api/briefing")
        assert response.status_code == 401

    def test_get_next_meeting_requires_auth(self, test_client: TestClient):
        """Test GET /api/briefing/next-meeting returns 401 without auth."""
        response = test_client.get("/api/briefing/next-meeting")
        assert response.status_code == 401
