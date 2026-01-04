"""Auth API router combining all auth endpoints."""

from fastapi import APIRouter

from src.api.auth.google import router as google_router
from src.api.auth.callback import router as callback_router

router = APIRouter()

# Include Google OAuth routes
router.include_router(google_router, tags=["auth"])
router.include_router(callback_router, tags=["auth"])
