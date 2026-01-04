"""Custom middleware for Summit backend."""

import time
import uuid
from typing import Callable
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response
from src.core.logging import get_logger, LogContext

logger = get_logger(__name__)


class RequestTimingMiddleware(BaseHTTPMiddleware):
    """Middleware to track and log request timing."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Generate request ID
        request_id = str(uuid.uuid4())[:8]

        # Start timing
        start_time = time.time()

        # Add request ID to request state
        request.state.request_id = request_id

        # Process request with logging context
        with LogContext(
            request_id=request_id,
            path=request.url.path,
            method=request.method,
        ):
            try:
                response = await call_next(request)

                # Calculate duration
                duration = time.time() - start_time
                duration_ms = round(duration * 1000, 2)

                # Add timing header
                response.headers["X-Request-ID"] = request_id
                response.headers["X-Response-Time"] = f"{duration_ms}ms"

                # Log request completion
                log_level = "warning" if response.status_code >= 400 else "info"
                log_msg = f"{request.method} {request.url.path} {response.status_code} {duration_ms}ms"

                if log_level == "warning":
                    logger.warning(log_msg, extra={
                        "status_code": response.status_code,
                        "duration_ms": duration_ms,
                    })
                else:
                    logger.info(log_msg, extra={
                        "status_code": response.status_code,
                        "duration_ms": duration_ms,
                    })

                return response

            except Exception as e:
                duration = time.time() - start_time
                duration_ms = round(duration * 1000, 2)

                logger.error(
                    f"{request.method} {request.url.path} ERROR {duration_ms}ms: {str(e)}",
                    extra={
                        "duration_ms": duration_ms,
                        "error_type": type(e).__name__,
                    },
                    exc_info=True,
                )
                raise


class RequestIDMiddleware(BaseHTTPMiddleware):
    """Middleware to ensure every request has a unique ID."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Check for existing request ID or generate new one
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())[:8]
        request.state.request_id = request_id

        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id

        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Middleware to add security headers to responses."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        response = await call_next(request)

        # Add security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-XSS-Protection"] = "1; mode=block"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        # Content Security Policy for API responses
        if "application/json" in response.headers.get("content-type", ""):
            response.headers["Content-Security-Policy"] = "default-src 'none'"

        return response


class UserContextMiddleware(BaseHTTPMiddleware):
    """Middleware to extract and log user context from authenticated requests."""

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Extract user ID from request if available
        user_id = None
        if hasattr(request.state, "user") and request.state.user:
            user_id = getattr(request.state.user, "id", None)

        # Add to logging context
        if user_id:
            with LogContext(user_id=user_id):
                return await call_next(request)
        else:
            return await call_next(request)
