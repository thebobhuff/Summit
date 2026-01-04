"""Contact profile service for building and retrieving contact information from email history."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from pydantic import BaseModel

from src.core.supabase import get_supabase_admin_client


class ContactProfile(BaseModel):
    """Contact profile built from email history."""

    email: str
    name: Optional[str] = None
    company: Optional[str] = None
    role: Optional[str] = None
    first_contact: Optional[datetime] = None
    last_contact: Optional[datetime] = None
    total_emails_sent: int = 0
    total_emails_received: int = 0
    interaction_frequency: str = "unknown"  # frequent, regular, occasional, rare
    is_vip: bool = False
    common_subjects: List[str] = []
    domains: List[str] = []


class ContactService:
    """Service for building and retrieving contact profiles from email history."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()

    async def get_contact_profile(self, email_address: str) -> ContactProfile:
        """Build a contact profile from email history.

        Args:
            email_address: Contact's email address

        Returns:
            ContactProfile with aggregated information
        """
        email_lower = email_address.lower()

        # Get emails sent by this contact
        received_emails = (
            self.supabase.table("emails")
            .select("id, from_name, from_address, subject, received_at")
            .eq("user_id", self.user_id)
            .ilike("from_address", email_lower)
            .order("received_at", desc=True)
            .execute()
        )

        # Get emails sent to this contact (check to_addresses and cc_addresses)
        sent_emails = (
            self.supabase.table("emails")
            .select("id, to_addresses, cc_addresses, subject, received_at")
            .eq("user_id", self.user_id)
            .or_(
                f"to_addresses.cs.{{{email_lower}}},cc_addresses.cs.{{{email_lower}}}"
            )
            .order("received_at", desc=True)
            .execute()
        )

        received_data = received_emails.data or []
        sent_data = sent_emails.data or []

        # Extract name from emails
        name = None
        for email in received_data:
            if email.get("from_name"):
                name = email["from_name"]
                break

        # Extract company and role from email address
        company, role = self._extract_company_info(email_address)

        # Calculate interaction dates
        all_emails = received_data + sent_data
        if all_emails:
            dates = [
                datetime.fromisoformat(e["received_at"].replace("Z", "+00:00"))
                for e in all_emails
                if e.get("received_at")
            ]
            if dates:
                first_contact = min(dates)
                last_contact = max(dates)
            else:
                first_contact = None
                last_contact = None
        else:
            first_contact = None
            last_contact = None

        # Calculate interaction frequency
        frequency = self._calculate_frequency(len(all_emails), first_contact, last_contact)

        # Extract common subjects
        subjects = [e.get("subject", "") for e in all_emails if e.get("subject")]
        common_subjects = self._extract_common_subjects(subjects)

        # Check if VIP
        is_vip = await self._is_vip_sender(email_address)

        # Extract domain
        domain = email_address.split("@")[1] if "@" in email_address else ""
        domains = [domain] if domain else []

        return ContactProfile(
            email=email_address,
            name=name,
            company=company,
            role=role,
            first_contact=first_contact,
            last_contact=last_contact,
            total_emails_sent=len(sent_data),
            total_emails_received=len(received_data),
            interaction_frequency=frequency,
            is_vip=is_vip,
            common_subjects=common_subjects[:5],  # Top 5 subjects
            domains=domains,
        )

    async def get_contacts_by_frequency(
        self,
        limit: int = 20,
        days: int = 30,
    ) -> List[Dict[str, Any]]:
        """Get most frequently contacted people.

        Args:
            limit: Maximum number of contacts to return
            days: Number of days to look back

        Returns:
            List of contacts with interaction counts
        """
        cutoff = datetime.utcnow() - timedelta(days=days)
        cutoff_str = cutoff.isoformat()

        # Get recent emails
        result = (
            self.supabase.table("emails")
            .select("from_address, from_name, to_addresses, cc_addresses")
            .eq("user_id", self.user_id)
            .gte("received_at", cutoff_str)
            .execute()
        )

        emails = result.data or []

        # Count interactions per contact
        contact_counts: Dict[str, Dict[str, Any]] = {}

        for email in emails:
            # Count sender
            sender = email.get("from_address", "").lower()
            if sender:
                if sender not in contact_counts:
                    contact_counts[sender] = {
                        "email": sender,
                        "name": email.get("from_name"),
                        "received_count": 0,
                        "sent_count": 0,
                    }
                contact_counts[sender]["received_count"] += 1

            # Count recipients
            for recipient in email.get("to_addresses", []) + email.get("cc_addresses", []):
                recipient_lower = recipient.lower()
                if recipient_lower not in contact_counts:
                    contact_counts[recipient_lower] = {
                        "email": recipient_lower,
                        "name": None,
                        "received_count": 0,
                        "sent_count": 0,
                    }
                contact_counts[recipient_lower]["sent_count"] += 1

        # Sort by total interactions
        sorted_contacts = sorted(
            contact_counts.values(),
            key=lambda c: c["received_count"] + c["sent_count"],
            reverse=True,
        )

        return sorted_contacts[:limit]

    async def search_contacts(
        self,
        query: str,
        limit: int = 10,
    ) -> List[Dict[str, Any]]:
        """Search contacts by name or email.

        Args:
            query: Search query
            limit: Maximum results

        Returns:
            List of matching contacts
        """
        # Search in emails
        result = (
            self.supabase.table("emails")
            .select("from_address, from_name")
            .eq("user_id", self.user_id)
            .or_(f"from_address.ilike.%{query}%,from_name.ilike.%{query}%")
            .limit(limit * 3)  # Get more to deduplicate
            .execute()
        )

        emails = result.data or []

        # Deduplicate by email
        seen = set()
        contacts = []
        for email in emails:
            addr = email.get("from_address", "").lower()
            if addr and addr not in seen:
                seen.add(addr)
                contacts.append({
                    "email": addr,
                    "name": email.get("from_name"),
                })

        return contacts[:limit]

    def _extract_company_info(self, email_address: str) -> tuple[Optional[str], Optional[str]]:
        """Extract company name and potential role from email address.

        Args:
            email_address: Email address to analyze

        Returns:
            Tuple of (company, role)
        """
        if "@" not in email_address:
            return None, None

        domain = email_address.split("@")[1].lower()

        # Skip common free email providers
        free_providers = [
            "gmail.com", "yahoo.com", "hotmail.com", "outlook.com",
            "icloud.com", "protonmail.com", "aol.com", "mail.com"
        ]
        if domain in free_providers:
            return None, None

        # Extract company name from domain
        company_part = domain.split(".")[0]
        company = company_part.replace("-", " ").replace("_", " ").title()

        return company, None  # Role detection would require more data

    def _calculate_frequency(
        self,
        total_emails: int,
        first_contact: Optional[datetime],
        last_contact: Optional[datetime],
    ) -> str:
        """Calculate interaction frequency category.

        Args:
            total_emails: Total number of emails exchanged
            first_contact: Date of first contact
            last_contact: Date of last contact

        Returns:
            Frequency category string
        """
        if not first_contact or not last_contact or total_emails == 0:
            return "unknown"

        # Calculate time span
        time_span = (last_contact - first_contact).days
        if time_span <= 0:
            time_span = 1

        # Calculate emails per month
        emails_per_month = (total_emails / time_span) * 30

        if emails_per_month >= 10:
            return "frequent"
        elif emails_per_month >= 4:
            return "regular"
        elif emails_per_month >= 1:
            return "occasional"
        else:
            return "rare"

    def _extract_common_subjects(self, subjects: List[str]) -> List[str]:
        """Extract common subject keywords/phrases.

        Args:
            subjects: List of email subjects

        Returns:
            List of common subject patterns
        """
        if not subjects:
            return []

        # Simple keyword extraction
        word_counts: Dict[str, int] = {}
        stop_words = {"re:", "fwd:", "fw:", "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for"}

        for subject in subjects:
            words = subject.lower().split()
            for word in words:
                cleaned = word.strip(".,!?()[]{}:;\"'")
                if len(cleaned) > 2 and cleaned not in stop_words:
                    word_counts[cleaned] = word_counts.get(cleaned, 0) + 1

        # Get top keywords
        sorted_words = sorted(word_counts.items(), key=lambda x: x[1], reverse=True)
        return [word for word, _ in sorted_words[:5]]

    async def _is_vip_sender(self, email_address: str) -> bool:
        """Check if sender is in VIP list.

        Args:
            email_address: Email to check

        Returns:
            True if VIP
        """
        try:
            result = (
                self.supabase.table("user_profiles")
                .select("vip_senders")
                .eq("id", self.user_id)
                .single()
                .execute()
            )

            vip_senders = result.data.get("vip_senders", []) if result.data else []
            return email_address.lower() in [v.lower() for v in vip_senders]
        except Exception:
            return False
