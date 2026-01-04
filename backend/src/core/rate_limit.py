"""API rate limiting middleware for FastAPI.

Constitution II: Security First - API rate limiting MUST be implemented to prevent abuse.
"""

import time
from collections import defaultdict
from dataclasses import dataclass
from typing import Callable, Dict, Optional, Tuple

from fastapi import HTTPException, Request, Response, status
from starlette.middleware.base import BaseHTTPMiddleware

from src.core.config import get_settings


@dataclass
class RateLimitConfig:
    """Configuration for rate limiting."""

    requests_per_minute: int = 60
    requests_per_hour: int = 1000
    burst_limit: int = 10  # Max requests in 1 second


class RateLimiter:
    """Token bucket rate limiter with sliding window."""

    def __init__(self, config: Optional[RateLimitConfig] = None):
        self.config = config or RateLimitConfig()
        # Store: {client_id: [(timestamp, count), ...]}
        self._minute_windows: Dict[str, list] = defaultdict(list)
        self._hour_windows: Dict[str, list] = defaultdict(list)
        self._second_counts: Dict[str, Tuple[float, int]] = {}

    def _clean_old_entries(self, entries: list, window_seconds: int) -> list:
        """Remove entries older than the window."""
        cutoff = time.time() - window_seconds
        return [e for e in entries if e[0] > cutoff]

    def _get_request_count(self, entries: list) -> int:
        """Sum up request counts in the window."""
        return sum(e[1] for e in entries)

    def is_allowed(self, client_id: str) -> Tuple[bool, Optional[str], Optional[int]]:
        """Check if request is allowed for client.

        Returns:
            Tuple of (allowed, reason_if_denied, retry_after_seconds)
        """
        now = time.time()

        # Check burst limit (per second)
        if client_id in self._second_counts:
            last_second, count = self._second_counts[client_id]
            if now - last_second < 1.0:
                if count >= self.config.burst_limit:
                    return False, "Burst limit exceeded", 1
                self._second_counts[client_id] = (last_second, count + 1)
            else:
                self._second_counts[client_id] = (now, 1)
        else:
            self._second_counts[client_id] = (now, 1)

        # Check per-minute limit
        self._minute_windows[client_id] = self._clean_old_entries(
            self._minute_windows[client_id], 60
        )
        minute_count = self._get_request_count(self._minute_windows[client_id])
        if minute_count >= self.config.requests_per_minute:
            return False, "Rate limit exceeded (per minute)", 60

        # Check per-hour limit
        self._hour_windows[client_id] = self._clean_old_entries(
            self._hour_windows[client_id], 3600
        )
        hour_count = self._get_request_count(self._hour_windows[client_id])
        if hour_count >= self.config.requests_per_hour:
            return False, "Rate limit exceeded (per hour)", 3600

        # Record this request
        self._minute_windows[client_id].append((now, 1))
        self._hour_windows[client_id].append((now, 1))

        return True, None, None

    def get_remaining(self, client_id: str) -> Dict[str, int]:
        """Get remaining requests for a client."""
        self._minute_windows[client_id] = self._clean_old_entries(
            self._minute_windows[client_id], 60
        )
        self._hour_windows[client_id] = self._clean_old_entries(
            self._hour_windows[client_id], 3600
        )

        minute_used = self._get_request_count(self._minute_windows[client_id])
        hour_used = self._get_request_count(self._hour_windows[client_id])

        return {
            "minute_remaining": max(0, self.config.requests_per_minute - minute_used),
            "hour_remaining": max(0, self.config.requests_per_hour - hour_used),
        }


# Global rate limiter instance
_rate_limiter: Optional[RateLimiter] = None


def get_rate_limiter() -> RateLimiter:
    """Get or create the global rate limiter."""
    global _rate_limiter
    if _rate_limiter is None:
        settings = get_settings()
        # Adjust limits based on environment
        if settings.is_production:
            config = RateLimitConfig(
                requests_per_minute=60,
                requests_per_hour=1000,
                burst_limit=10,
            )
        else:
            # More lenient in development
            config = RateLimitConfig(
                requests_per_minute=120,
                requests_per_hour=5000,
                burst_limit=20,
            )
        _rate_limiter = RateLimiter(config)
    return _rate_limiter


def get_client_id(request: Request) -> str:
    """Extract client identifier from request.

    Uses IP address for unauthenticated requests,
    or user ID for authenticated requests.
    """
    # Check for authenticated user ID in request state
    if hasattr(request.state, "user_id") and request.state.user_id:
        return f"user:{request.state.user_id}"

    # Check X-Forwarded-For header for proxied requests
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        # Take the first IP (original client)
        return f"ip:{forwarded.split(',')[0].strip()}"

    # Fall back to direct client IP
    client_host = request.client.host if request.client else "unknown"
    return f"ip:{client_host}"


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Middleware to enforce rate limits on API requests."""

    # Paths that bypass rate limiting
    EXEMPT_PATHS = {"/health", "/", "/docs", "/redoc", "/openapi.json"}

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        """Process request and enforce rate limits."""
        # Skip rate limiting for exempt paths
        if request.url.path in self.EXEMPT_PATHS:
            return await call_next(request)

        # Skip rate limiting for OPTIONS requests (CORS preflight)
        if request.method == "OPTIONS":
            return await call_next(request)

        rate_limiter = get_rate_limiter()
        client_id = get_client_id(request)

        allowed, reason, retry_after = rate_limiter.is_allowed(client_id)

        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=reason,
                headers={"Retry-After": str(retry_after)},
            )

        # Process the request
        response = await call_next(request)

        # Add rate limit headers to response
        remaining = rate_limiter.get_remaining(client_id)
        response.headers["X-RateLimit-Limit-Minute"] = str(
            rate_limiter.config.requests_per_minute
        )
        response.headers["X-RateLimit-Remaining-Minute"] = str(
            remaining["minute_remaining"]
        )
        response.headers["X-RateLimit-Limit-Hour"] = str(
            rate_limiter.config.requests_per_hour
        )
        response.headers["X-RateLimit-Remaining-Hour"] = str(
            remaining["hour_remaining"]
        )

        return response
