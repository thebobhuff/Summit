"""Google Workspace API service for Gmail, Calendar, and Drive."""

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build, Resource

from src.services.token_service import TokenService


class GoogleWorkspaceService:
    """Base service for Google Workspace API operations."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID for token lookup
        """
        self.user_id = user_id
        self.token_service = TokenService()
        self._gmail: Optional[Resource] = None
        self._calendar: Optional[Resource] = None
        self._drive: Optional[Resource] = None

    async def _get_credentials(self) -> Optional[Credentials]:
        """Get valid Google credentials for the user."""
        tokens = await self.token_service.get_tokens(self.user_id)
        if not tokens:
            return None

        # Check if token needs refresh
        expires_at = datetime.fromisoformat(tokens["expires_at"].replace("Z", "+00:00"))
        if expires_at <= datetime.now(timezone.utc) + timedelta(minutes=5):
            tokens = await self.token_service.refresh_tokens(self.user_id)
            if not tokens:
                return None

        return self.token_service.get_google_credentials(tokens)

    async def get_gmail_service(self) -> Optional[Resource]:
        """Get Gmail API service."""
        if self._gmail:
            return self._gmail

        credentials = await self._get_credentials()
        if not credentials:
            return None

        self._gmail = build("gmail", "v1", credentials=credentials)
        return self._gmail

    async def get_calendar_service(self) -> Optional[Resource]:
        """Get Calendar API service."""
        if self._calendar:
            return self._calendar

        credentials = await self._get_credentials()
        if not credentials:
            return None

        self._calendar = build("calendar", "v3", credentials=credentials)
        return self._calendar

    async def get_drive_service(self) -> Optional[Resource]:
        """Get Drive API service."""
        if self._drive:
            return self._drive

        credentials = await self._get_credentials()
        if not credentials:
            return None

        self._drive = build("drive", "v3", credentials=credentials)
        return self._drive


class GmailService(GoogleWorkspaceService):
    """Service for Gmail API operations."""

    async def list_messages(
        self,
        query: str = "",
        max_results: int = 50,
        page_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        """List messages from Gmail.

        Args:
            query: Gmail search query (e.g., "is:unread")
            max_results: Maximum messages to return
            page_token: Pagination token

        Returns:
            Dict with messages list and next page token
        """
        gmail = await self.get_gmail_service()
        if not gmail:
            return {"messages": [], "nextPageToken": None}

        request = gmail.users().messages().list(
            userId="me",
            q=query,
            maxResults=max_results,
            pageToken=page_token,
        )
        return request.execute()

    async def get_message(self, message_id: str, format: str = "full") -> Optional[Dict[str, Any]]:
        """Get a specific message.

        Args:
            message_id: Gmail message ID
            format: Message format (full, metadata, minimal)

        Returns:
            Message data or None
        """
        gmail = await self.get_gmail_service()
        if not gmail:
            return None

        request = gmail.users().messages().get(
            userId="me",
            id=message_id,
            format=format,
        )
        return request.execute()

    async def send_message(self, message: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Send an email message.

        Args:
            message: Message in RFC 2822 format, base64url encoded

        Returns:
            Sent message data or None
        """
        gmail = await self.get_gmail_service()
        if not gmail:
            return None

        request = gmail.users().messages().send(
            userId="me",
            body=message,
        )
        return request.execute()


class CalendarService(GoogleWorkspaceService):
    """Service for Google Calendar API operations."""

    async def list_events(
        self,
        time_min: Optional[datetime] = None,
        time_max: Optional[datetime] = None,
        calendar_id: str = "primary",
        max_results: int = 100,
    ) -> List[Dict[str, Any]]:
        """List calendar events.

        Args:
            time_min: Start of time range (defaults to now)
            time_max: End of time range
            calendar_id: Calendar ID (default: primary)
            max_results: Maximum events to return

        Returns:
            List of event data
        """
        calendar = await self.get_calendar_service()
        if not calendar:
            return []

        if not time_min:
            time_min = datetime.now(timezone.utc)

        params = {
            "calendarId": calendar_id,
            "timeMin": time_min.isoformat(),
            "maxResults": max_results,
            "singleEvents": True,
            "orderBy": "startTime",
        }

        if time_max:
            params["timeMax"] = time_max.isoformat()

        request = calendar.events().list(**params)
        result = request.execute()
        return result.get("items", [])

    async def get_event(
        self,
        event_id: str,
        calendar_id: str = "primary",
    ) -> Optional[Dict[str, Any]]:
        """Get a specific calendar event.

        Args:
            event_id: Google Calendar event ID
            calendar_id: Calendar ID

        Returns:
            Event data or None
        """
        calendar = await self.get_calendar_service()
        if not calendar:
            return None

        request = calendar.events().get(
            calendarId=calendar_id,
            eventId=event_id,
        )
        return request.execute()


class DriveService(GoogleWorkspaceService):
    """Service for Google Drive API operations."""

    async def list_files(
        self,
        query: str = "",
        max_results: int = 50,
        page_token: Optional[str] = None,
    ) -> Dict[str, Any]:
        """List files from Google Drive.

        Args:
            query: Drive search query
            max_results: Maximum files to return
            page_token: Pagination token

        Returns:
            Dict with files list and next page token
        """
        drive = await self.get_drive_service()
        if not drive:
            return {"files": [], "nextPageToken": None}

        params = {
            "pageSize": max_results,
            "fields": "nextPageToken, files(id, name, mimeType, webViewLink, iconLink, modifiedTime)",
        }

        if query:
            params["q"] = query
        if page_token:
            params["pageToken"] = page_token

        request = drive.files().list(**params)
        return request.execute()

    async def get_file(self, file_id: str) -> Optional[Dict[str, Any]]:
        """Get file metadata.

        Args:
            file_id: Google Drive file ID

        Returns:
            File metadata or None
        """
        drive = await self.get_drive_service()
        if not drive:
            return None

        request = drive.files().get(
            fileId=file_id,
            fields="id, name, mimeType, webViewLink, iconLink, modifiedTime, owners, shared",
        )
        return request.execute()
