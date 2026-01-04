"""Test if we can access Gmail with stored tokens."""

import sys
import os

# Load .env from root directory
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

import asyncio
from src.services.token_service import TokenService
from src.services.gmail_service import EmailService

async def test_gmail():
    """Test Gmail access."""
    user_id = "0bde9dbb-1536-442e-8f91-36ae314f2d82"

    print(f"Testing Gmail access for user {user_id}...")

    # Check if tokens exist
    token_service = TokenService()
    tokens = await token_service.get_tokens(user_id)

    if not tokens:
        print("ERROR: No tokens found for user!")
        return

    print(f"[OK] Found tokens for provider: {tokens.get('provider')}")
    print(f"  Expires at: {tokens.get('expires_at')}")

    # Try to access Gmail
    email_service = EmailService(user_id)

    try:
        # Get Gmail service
        service = await email_service.get_gmail_service()
        print("[OK] Successfully authenticated with Gmail!")

        # Try to get message count
        results = service.users().messages().list(userId='me', maxResults=1).execute()
        message_count = results.get('resultSizeEstimate', 0)
        print(f"[OK] Can access Gmail! Estimated message count: {message_count}")

        return True

    except Exception as e:
        print(f"[FAIL] Gmail access failed: {e}")
        return False

if __name__ == "__main__":
    success = asyncio.run(test_gmail())
    sys.exit(0 if success else 1)
