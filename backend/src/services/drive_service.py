"""Google Drive service for file suggestions and attachment handling."""

from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from src.core.supabase import get_supabase_admin_client
from src.services.google_workspace import DriveService as GoogleDriveService


class DriveFileService:
    """Service for Drive file suggestions and attachment management."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()
        self.drive = GoogleDriveService(user_id)

    async def search_files(
        self,
        query: str,
        max_results: int = 10,
        file_types: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Search for files in Google Drive.

        Args:
            query: Search query text
            max_results: Maximum number of results
            file_types: Optional list of MIME types to filter

        Returns:
            List of matching files
        """
        # Build Drive query
        search_terms = [f"fullText contains '{query}'"]
        search_terms.append("trashed = false")

        if file_types:
            type_filters = " or ".join([f"mimeType = '{t}'" for t in file_types])
            search_terms.append(f"({type_filters})")

        drive_query = " and ".join(search_terms)

        result = await self.drive.list_files(
            query=drive_query,
            max_results=max_results,
        )

        files = result.get("files", [])

        # Cache files in local database
        for file in files:
            await self._cache_file(file)

        return files

    async def get_recent_files(
        self,
        max_results: int = 20,
        days: int = 30,
    ) -> List[Dict[str, Any]]:
        """Get recently modified files.

        Args:
            max_results: Maximum number of results
            days: Number of days to look back

        Returns:
            List of recent files
        """
        cutoff = datetime.utcnow() - timedelta(days=days)
        cutoff_str = cutoff.isoformat() + "Z"

        drive_query = f"modifiedTime > '{cutoff_str}' and trashed = false"

        result = await self.drive.list_files(
            query=drive_query,
            max_results=max_results,
        )

        return result.get("files", [])

    async def suggest_attachments_for_email(
        self,
        email_subject: str,
        email_body: str,
        max_suggestions: int = 5,
    ) -> List[Dict[str, Any]]:
        """Suggest relevant files to attach based on email content.

        Args:
            email_subject: Email subject
            email_body: Email body text
            max_suggestions: Maximum number of suggestions

        Returns:
            List of suggested files with relevance info
        """
        suggestions = []

        # Extract potential keywords from subject and body
        keywords = self._extract_keywords(email_subject, email_body)

        if not keywords:
            return []

        # Search for files matching keywords
        for keyword in keywords[:3]:  # Limit to top 3 keywords
            files = await self.search_files(keyword, max_results=5)
            for file in files:
                if not any(s["id"] == file["id"] for s in suggestions):
                    suggestions.append({
                        **file,
                        "matched_keyword": keyword,
                    })

        # Sort by modification time (most recent first)
        suggestions.sort(
            key=lambda f: f.get("modifiedTime", ""),
            reverse=True,
        )

        return suggestions[:max_suggestions]

    async def suggest_attachments_for_contact(
        self,
        contact_email: str,
        max_suggestions: int = 5,
    ) -> List[Dict[str, Any]]:
        """Suggest files that have been shared with or mention a contact.

        Args:
            contact_email: Contact's email address
            max_suggestions: Maximum number of suggestions

        Returns:
            List of suggested files
        """
        # Search for files shared with the contact
        drive_query = f"'{contact_email}' in readers or '{contact_email}' in writers"

        result = await self.drive.list_files(
            query=drive_query,
            max_results=max_suggestions,
        )

        return result.get("files", [])

    async def get_file_details(self, file_id: str) -> Optional[Dict[str, Any]]:
        """Get detailed file information.

        Args:
            file_id: Google Drive file ID

        Returns:
            File details or None
        """
        return await self.drive.get_file(file_id)

    async def get_cached_files(
        self,
        limit: int = 20,
    ) -> List[Dict[str, Any]]:
        """Get cached file references from local database.

        Args:
            limit: Maximum number of files

        Returns:
            List of cached files
        """
        result = (
            self.supabase.table("documents")
            .select("*")
            .eq("user_id", self.user_id)
            .order("last_modified_at", desc=True)
            .limit(limit)
            .execute()
        )

        return result.data or []

    async def _cache_file(self, file: Dict[str, Any]) -> None:
        """Cache a file reference in the local database.

        Args:
            file: File data from Drive API
        """
        try:
            self.supabase.table("documents").upsert(
                {
                    "user_id": self.user_id,
                    "drive_id": file.get("id"),
                    "name": file.get("name"),
                    "mime_type": file.get("mimeType"),
                    "web_view_link": file.get("webViewLink"),
                    "icon_link": file.get("iconLink"),
                    "last_modified_at": file.get("modifiedTime"),
                    "cached_at": datetime.utcnow().isoformat(),
                },
                on_conflict="user_id,drive_id",
            ).execute()
        except Exception:
            # Silently fail caching - not critical
            pass

    def _extract_keywords(
        self,
        subject: str,
        body: str,
    ) -> List[str]:
        """Extract relevant keywords from email content.

        Args:
            subject: Email subject
            body: Email body

        Returns:
            List of keywords
        """
        # Common file-related terms to look for
        file_indicators = [
            "attached", "attachment", "document", "file", "report",
            "presentation", "spreadsheet", "deck", "slides", "proposal",
            "contract", "agreement", "invoice", "pdf", "doc", "excel",
        ]

        # Combine and normalize text
        text = f"{subject} {body}".lower()

        # Find mentioned file indicators
        keywords = []

        # Look for words after file indicators (e.g., "the Q3 report")
        import re
        for indicator in file_indicators:
            if indicator in text:
                # Find words near the indicator
                pattern = rf"{indicator}\s+(\w+)"
                matches = re.findall(pattern, text)
                keywords.extend(matches)

        # Also look for capitalized phrases (potential file names)
        # e.g., "Q3 Report", "2024 Budget"
        cap_pattern = r'\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)\b'
        full_text = f"{subject} {body}"
        cap_matches = re.findall(cap_pattern, full_text)
        keywords.extend(cap_matches)

        # Look for date patterns (e.g., "Q3", "2024", "January")
        date_pattern = r'\b(Q[1-4]|20\d{2}|January|February|March|April|May|June|July|August|September|October|November|December)\b'
        date_matches = re.findall(date_pattern, full_text, re.IGNORECASE)
        keywords.extend(date_matches)

        # Deduplicate and filter
        seen = set()
        unique_keywords = []
        for kw in keywords:
            kw_lower = kw.lower().strip()
            if kw_lower and kw_lower not in seen and len(kw_lower) > 2:
                seen.add(kw_lower)
                unique_keywords.append(kw)

        return unique_keywords[:10]  # Limit to 10 keywords
