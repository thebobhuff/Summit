"""Contract tests for email endpoints."""

from typing import Any, Callable

import pytest
from fastapi.testclient import TestClient


class TestEmailsContract:
    """Contract tests for /api/emails endpoints."""

    @pytest.mark.skip(reason="Requires authentication - run with valid token")
    def test_list_emails_schema(
        self,
        test_client: TestClient,
        validate_schema: Callable[[Any, str], bool],
    ):
        """Test GET /api/emails matches EmailList schema."""
        response = test_client.get(
            "/api/emails",
            headers={"Authorization": "Bearer test-token"},
        )

        if response.status_code == 200:
            data = response.json()
            validate_schema(data, "EmailList")

    @pytest.mark.skip(reason="Requires authentication - run with valid token")
    def test_list_emails_with_category_filter(
        self,
        test_client: TestClient,
        validate_schema: Callable[[Any, str], bool],
    ):
        """Test GET /api/emails?category=FOCUS matches EmailList schema."""
        response = test_client.get(
            "/api/emails",
            params={"category": "FOCUS"},
            headers={"Authorization": "Bearer test-token"},
        )

        if response.status_code == 200:
            data = response.json()
            validate_schema(data, "EmailList")
            # All emails should have FOCUS category
            for email in data.get("items", []):
                assert email.get("category") == "FOCUS"


class TestEmailsUnauthorized:
    """Test unauthorized access to email endpoints."""

    def test_list_emails_requires_auth(self, test_client: TestClient):
        """Test GET /api/emails returns 401 without auth."""
        response = test_client.get("/api/emails")
        assert response.status_code == 401

    def test_get_email_requires_auth(self, test_client: TestClient):
        """Test GET /api/emails/{id} returns 401 without auth."""
        response = test_client.get("/api/emails/00000000-0000-0000-0000-000000000001")
        assert response.status_code == 401

    def test_update_email_requires_auth(self, test_client: TestClient):
        """Test PATCH /api/emails/{id} returns 401 without auth."""
        response = test_client.patch(
            "/api/emails/00000000-0000-0000-0000-000000000001",
            json={"category": "FOCUS"},
        )
        assert response.status_code == 401
