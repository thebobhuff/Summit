"""Summit Backend API - FastAPI Application."""

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.core.config import get_settings
from src.core.rate_limit import RateLimitMiddleware


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Application lifespan handler for startup/shutdown events."""
    # Startup
    settings = get_settings()
    print(f"Starting Summit API in {settings.app_env} mode")
    yield
    # Shutdown
    print("Shutting down Summit API")


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title="Summit API",
        description="Executive AI Productivity Suite Backend",
        version="0.1.0",
        docs_url="/docs" if settings.app_debug else None,
        redoc_url="/redoc" if settings.app_debug else None,
        lifespan=lifespan,
    )

    # Configure CORS
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Add rate limiting middleware (Constitution II: Security First)
    app.add_middleware(RateLimitMiddleware)

    # Health check endpoint
    @app.get("/health")
    async def health_check():
        """Health check endpoint for load balancers."""
        return {"status": "healthy", "service": "summit-api"}

    # API info endpoint
    @app.get("/")
    async def root():
        """API root endpoint with basic info."""
        return {
            "name": "Summit API",
            "version": "0.1.0",
            "docs": "/docs" if settings.app_debug else None,
        }

    # Register routers
    from src.api.auth.router import router as auth_router
    from src.api.briefing.router import router as briefing_router
    from src.api.calendar.router import router as calendar_router
    from src.api.emails.router import router as emails_router
    from src.api.tasks.router import router as tasks_router
    from src.api.drive.router import router as drive_router
    from src.api.intelligence.router import router as intelligence_router
    from src.api.admin_sync import router as admin_sync_router

    app.include_router(auth_router, prefix="/api/auth", tags=["auth"])
    app.include_router(briefing_router, prefix="/api/briefing", tags=["briefing"])
    app.include_router(calendar_router, prefix="/api/calendar", tags=["calendar"])
    app.include_router(emails_router, prefix="/api/emails", tags=["emails"])
    app.include_router(tasks_router, prefix="/api/tasks", tags=["tasks"])
    app.include_router(drive_router, prefix="/api/drive", tags=["drive"])
    app.include_router(intelligence_router, prefix="/api/intelligence", tags=["intelligence"])
    app.include_router(admin_sync_router, tags=["admin"])

    return app


# Create application instance
app = create_app()
