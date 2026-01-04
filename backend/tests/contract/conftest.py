"""Pytest fixtures for contract testing."""

import os
from pathlib import Path
from typing import Any, Dict

import pytest
import yaml
from fastapi.testclient import TestClient

from src.main import app


@pytest.fixture(scope="session")
def test_client() -> TestClient:
    """Create test client for API requests."""
    return TestClient(app)


@pytest.fixture(scope="session")
def openapi_spec() -> Dict[str, Any]:
    """Load OpenAPI specification from file."""
    spec_path = Path(__file__).parents[4] / "specs/001-summit-platform/contracts/openapi.yaml"

    if not spec_path.exists():
        pytest.skip(f"OpenAPI spec not found at {spec_path}")

    with open(spec_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


@pytest.fixture(scope="session")
def api_schemas(openapi_spec: Dict[str, Any]) -> Dict[str, Any]:
    """Extract schemas from OpenAPI spec."""
    return openapi_spec.get("components", {}).get("schemas", {})


@pytest.fixture(scope="session")
def api_paths(openapi_spec: Dict[str, Any]) -> Dict[str, Any]:
    """Extract paths from OpenAPI spec."""
    return openapi_spec.get("paths", {})


def validate_response_schema(response_data: Any, schema: Dict[str, Any], schemas: Dict[str, Any]) -> bool:
    """Validate response data against OpenAPI schema.

    Args:
        response_data: The actual response data
        schema: The expected schema from OpenAPI
        schemas: All available schemas for $ref resolution

    Returns:
        True if valid, raises AssertionError otherwise
    """
    # Handle $ref
    if "$ref" in schema:
        ref_name = schema["$ref"].split("/")[-1]
        schema = schemas.get(ref_name, {})

    schema_type = schema.get("type")

    if schema_type == "object":
        assert isinstance(response_data, dict), f"Expected object, got {type(response_data)}"

        # Check required fields
        required = schema.get("required", [])
        for field in required:
            assert field in response_data, f"Missing required field: {field}"

        # Validate properties
        properties = schema.get("properties", {})
        for key, value in response_data.items():
            if key in properties:
                validate_response_schema(value, properties[key], schemas)

    elif schema_type == "array":
        assert isinstance(response_data, list), f"Expected array, got {type(response_data)}"
        items_schema = schema.get("items", {})
        for item in response_data:
            validate_response_schema(item, items_schema, schemas)

    elif schema_type == "string":
        assert isinstance(response_data, str), f"Expected string, got {type(response_data)}"

    elif schema_type == "integer":
        assert isinstance(response_data, int), f"Expected integer, got {type(response_data)}"

    elif schema_type == "number":
        assert isinstance(response_data, (int, float)), f"Expected number, got {type(response_data)}"

    elif schema_type == "boolean":
        assert isinstance(response_data, bool), f"Expected boolean, got {type(response_data)}"

    return True


@pytest.fixture
def validate_schema(api_schemas: Dict[str, Any]):
    """Fixture that returns a schema validation function."""
    def _validate(response_data: Any, schema_name: str) -> bool:
        schema = api_schemas.get(schema_name)
        if not schema:
            pytest.skip(f"Schema '{schema_name}' not found in OpenAPI spec")
        return validate_response_schema(response_data, schema, api_schemas)
    return _validate
