"""Gmail service for fetching and processing emails."""

import base64
from datetime import datetime, timedelta, timezone
from email.utils import parseaddr
from typing import Any, Dict, List, Optional
from uuid import UUID

from src.core.supabase import get_supabase_admin_client
from src.services.google_workspace import GmailService


def decode_base64(data: str) -> str:
    """Decode base64url encoded string."""
    # Add padding if necessary
    padding = 4 - len(data) % 4
    if padding != 4:
        data += "=" * padding
    return base64.urlsafe_b64decode(data).decode("utf-8", errors="ignore")


def extract_email_body(payload: Dict[str, Any]) -> tuple[str, str]:
    """Extract text and HTML body from email payload.

    Args:
        payload: Gmail API message payload

    Returns:
        Tuple of (text_body, html_body)
    """
    text_body = ""
    html_body = ""

    def process_part(part: Dict[str, Any]):
        nonlocal text_body, html_body
        mime_type = part.get("mimeType", "")
        body = part.get("body", {})

        if mime_type == "text/plain" and body.get("data"):
            text_body = decode_base64(body["data"])
        elif mime_type == "text/html" and body.get("data"):
            html_body = decode_base64(body["data"])
        elif "parts" in part:
            for sub_part in part["parts"]:
                process_part(sub_part)

    process_part(payload)
    return text_body, html_body


def parse_email_headers(headers: List[Dict[str, str]]) -> Dict[str, str]:
    """Parse email headers into a dictionary."""
    result = {}
    for header in headers:
        name = header.get("name", "").lower()
        value = header.get("value", "")
        if name in ["from", "to", "cc", "subject", "date"]:
            result[name] = value
    return result


def parse_addresses(address_string: str) -> List[str]:
    """Parse comma-separated email addresses."""
    if not address_string:
        return []
    addresses = []
    for part in address_string.split(","):
        _, email = parseaddr(part.strip())
        if email:
            addresses.append(email)
    return addresses


class EmailService:
    """Service for Gmail operations and local email management."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.gmail = GmailService(user_id)
        self.supabase = get_supabase_admin_client()

    async def fetch_emails(
        self,
        query: str = "is:inbox",
        max_results: int = 50,
        since_date: Optional[datetime] = None,
    ) -> List[Dict[str, Any]]:
        """Fetch emails from Gmail.

        Args:
            query: Gmail search query
            max_results: Maximum emails to fetch
            since_date: Only fetch emails after this date

        Returns:
            List of processed email data
        """
        if since_date:
            date_str = since_date.strftime("%Y/%m/%d")
            query = f"{query} after:{date_str}"

        # List message IDs
        result = await self.gmail.list_messages(query=query, max_results=max_results)
        messages = result.get("messages", [])

        emails = []
        for msg_ref in messages:
            email_data = await self._fetch_and_process_email(msg_ref["id"])
            if email_data:
                emails.append(email_data)

        return emails

    async def _fetch_and_process_email(self, message_id: str) -> Optional[Dict[str, Any]]:
        """Fetch and process a single email.

        Args:
            message_id: Gmail message ID

        Returns:
            Processed email data or None
        """
        message = await self.gmail.get_message(message_id)
        if not message:
            return None

        payload = message.get("payload", {})
        headers = parse_email_headers(payload.get("headers", []))
        text_body, html_body = extract_email_body(payload)

        # Parse from address
        from_header = headers.get("from", "")
        from_name, from_address = parseaddr(from_header)

        # Parse dates
        internal_date = int(message.get("internalDate", 0)) / 1000
        received_at = datetime.fromtimestamp(internal_date, tz=timezone.utc)

        # Check labels
        labels = message.get("labelIds", [])

        return {
            "gmail_id": message["id"],
            "thread_id": message.get("threadId"),
            "from_address": from_address or from_header,
            "from_name": from_name or None,
            "to_addresses": parse_addresses(headers.get("to", "")),
            "cc_addresses": parse_addresses(headers.get("cc", "")),
            "subject": headers.get("subject"),
            "snippet": message.get("snippet"),
            "body_text": text_body,
            "body_html": html_body,
            "received_at": received_at.isoformat(),
            "is_read": "UNREAD" not in labels,
            "is_starred": "STARRED" in labels,
            "labels": labels,
            "has_attachments": any(
                p.get("filename") for p in payload.get("parts", [])
            ),
        }

    async def sync_emails(
        self,
        days_back: int = 30,
        max_emails: int = 500,
    ) -> Dict[str, int]:
        """Sync emails from Gmail to local database.

        Args:
            days_back: Number of days to sync
            max_emails: Maximum emails to sync

        Returns:
            Stats about synced emails
        """
        since_date = datetime.now(timezone.utc) - timedelta(days=days_back)
        emails = await self.fetch_emails(
            query="is:inbox OR is:sent",
            max_results=max_emails,
            since_date=since_date,
        )

        inserted = 0
        updated = 0

        for email_data in emails:
            # Check if email exists
            existing = (
                self.supabase.table("emails")
                .select("id")
                .eq("user_id", self.user_id)
                .eq("gmail_id", email_data["gmail_id"])
                .execute()
            )

            email_data["user_id"] = self.user_id

            if existing.data:
                # Update existing
                self.supabase.table("emails").update(email_data).eq(
                    "id", existing.data[0]["id"]
                ).execute()
                updated += 1
            else:
                # Insert new
                self.supabase.table("emails").insert(email_data).execute()
                inserted += 1

        return {"inserted": inserted, "updated": updated, "total": len(emails)}

    async def get_email_stats(self) -> Dict[str, int]:
        """Get email statistics for dashboard.

        Returns:
            Dict with email counts by category
        """
        # Get unread count
        unread = (
            self.supabase.table("emails")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("is_read", False)
            .execute()
        )

        # Get counts by category
        focus = (
            self.supabase.table("emails")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("category", "FOCUS")
            .eq("is_read", False)
            .execute()
        )

        review = (
            self.supabase.table("emails")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("category", "REVIEW")
            .eq("is_read", False)
            .execute()
        )

        # Get today's received
        today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        today = (
            self.supabase.table("emails")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .gte("received_at", today_start.isoformat())
            .execute()
        )

        return {
            "total_unread": unread.count or 0,
            "focus_count": focus.count or 0,
            "review_count": review.count or 0,
            "today_received": today.count or 0,
        }

    async def send_email(
        self,
        to: List[str],
        subject: str,
        body: str,
        cc: Optional[List[str]] = None,
        reply_to_message_id: Optional[str] = None,
        thread_id: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Send an email via Gmail.

        Args:
            to: List of recipient email addresses
            subject: Email subject
            body: Email body (plain text)
            cc: Optional list of CC addresses
            reply_to_message_id: Gmail message ID if this is a reply
            thread_id: Gmail thread ID for threading

        Returns:
            Sent message data or None
        """
        from email.mime.text import MIMEText
        from email.mime.multipart import MIMEMultipart

        # Create message
        message = MIMEMultipart("alternative")
        message["To"] = ", ".join(to)
        message["Subject"] = subject

        if cc:
            message["Cc"] = ", ".join(cc)

        if reply_to_message_id:
            message["In-Reply-To"] = reply_to_message_id
            message["References"] = reply_to_message_id

        # Add plain text body
        text_part = MIMEText(body, "plain")
        message.attach(text_part)

        # Encode message
        encoded_message = base64.urlsafe_b64encode(message.as_bytes()).decode("utf-8")

        # Build request body
        request_body: Dict[str, Any] = {"raw": encoded_message}

        if thread_id:
            request_body["threadId"] = thread_id

        # Send via Gmail API
        result = await self.gmail.send_message(request_body)

        if result:
            # Store sent email in local database
            sent_email = await self._fetch_and_process_email(result["id"])
            if sent_email:
                sent_email["user_id"] = self.user_id
                sent_email["category"] = "REVIEW"  # Sent emails go to REVIEW
                sent_email["is_read"] = True
                self.supabase.table("emails").insert(sent_email).execute()

        return result

    async def send_reply(
        self,
        original_email_id: str,
        body: str,
        subject: Optional[str] = None,
        cc: Optional[List[str]] = None,
    ) -> Optional[Dict[str, Any]]:
        """Send a reply to an existing email.

        Args:
            original_email_id: Local email UUID
            body: Reply body
            subject: Optional new subject (defaults to Re: original)
            cc: Optional CC addresses

        Returns:
            Sent message data or None
        """
        # Get original email
        original = (
            self.supabase.table("emails")
            .select("gmail_id, thread_id, from_address, subject")
            .eq("id", original_email_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        if not original.data:
            return None

        original_data = original.data

        # Build reply subject
        reply_subject = subject
        if not reply_subject:
            orig_subject = original_data.get("subject", "")
            if orig_subject and not orig_subject.lower().startswith("re:"):
                reply_subject = f"Re: {orig_subject}"
            else:
                reply_subject = orig_subject

        # Send to original sender
        return await self.send_email(
            to=[original_data["from_address"]],
            subject=reply_subject or "",
            body=body,
            cc=cc,
            reply_to_message_id=original_data.get("gmail_id"),
            thread_id=original_data.get("thread_id"),
        )
