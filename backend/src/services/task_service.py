"""Task management service."""

from datetime import date, datetime, time, timedelta
from typing import Any, Dict, List, Literal, Optional
from uuid import UUID

from src.core.supabase import get_supabase_admin_client


TaskStatus = Literal["todo", "in_progress", "done", "waiting"]
TaskSource = Literal["manual", "email", "meeting"]


class TaskService:
    """Service for task CRUD and management operations."""

    def __init__(self, user_id: str):
        """Initialize service for a specific user.

        Args:
            user_id: User's UUID
        """
        self.user_id = user_id
        self.supabase = get_supabase_admin_client()

    async def create_task(
        self,
        title: str,
        description: Optional[str] = None,
        priority: int = 3,
        due_date: Optional[date] = None,
        due_time: Optional[time] = None,
        source: TaskSource = "manual",
        source_email_id: Optional[str] = None,
        source_meeting_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        """Create a new task.

        Args:
            title: Task title
            description: Optional description
            priority: Priority 1-5 (1=highest)
            due_date: Optional due date
            due_time: Optional due time
            source: Task source (manual, email, meeting)
            source_email_id: Linked email ID if from email
            source_meeting_id: Linked meeting ID if from meeting

        Returns:
            Created task record
        """
        # Get next position
        max_position = (
            self.supabase.table("tasks")
            .select("position")
            .eq("user_id", self.user_id)
            .eq("status", "todo")
            .order("position", desc=True)
            .limit(1)
            .execute()
        )

        next_position = (max_position.data[0]["position"] + 1) if max_position.data else 0

        task_data = {
            "user_id": self.user_id,
            "title": title,
            "description": description,
            "priority": priority,
            "status": "todo",
            "source": source,
            "position": next_position,
        }

        if due_date:
            task_data["due_date"] = str(due_date)
        if due_time:
            task_data["due_time"] = str(due_time)
        if source_email_id:
            task_data["source_email_id"] = source_email_id
        if source_meeting_id:
            task_data["source_meeting_id"] = source_meeting_id

        result = self.supabase.table("tasks").insert(task_data).execute()

        return result.data[0] if result.data else {}

    async def create_task_from_email(
        self,
        email_id: str,
        title: str,
        description: Optional[str] = None,
        priority: int = 3,
        due_date: Optional[date] = None,
    ) -> Dict[str, Any]:
        """Create a task linked to an email.

        Args:
            email_id: Source email UUID
            title: Task title (can be extracted from email)
            description: Task description
            priority: Priority 1-5
            due_date: Optional due date

        Returns:
            Created task record
        """
        # Verify email exists and belongs to user
        email = (
            self.supabase.table("emails")
            .select("id, subject, from_address, from_name")
            .eq("id", email_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        if not email.data:
            raise ValueError("Email not found")

        # Add email context to description if not provided
        if not description:
            sender = email.data.get("from_name") or email.data.get("from_address")
            description = f"From email: {email.data.get('subject', '(no subject)')}\nSender: {sender}"

        return await self.create_task(
            title=title,
            description=description,
            priority=priority,
            due_date=due_date,
            source="email",
            source_email_id=email_id,
        )

    async def get_task(self, task_id: str) -> Optional[Dict[str, Any]]:
        """Get a single task by ID.

        Args:
            task_id: Task UUID

        Returns:
            Task record or None
        """
        result = (
            self.supabase.table("tasks")
            .select("*, emails(id, subject, from_address), meetings(id, title)")
            .eq("id", task_id)
            .eq("user_id", self.user_id)
            .single()
            .execute()
        )

        return result.data if result.data else None

    async def list_tasks(
        self,
        status: Optional[TaskStatus] = None,
        source: Optional[TaskSource] = None,
        include_done: bool = False,
        limit: int = 100,
    ) -> List[Dict[str, Any]]:
        """List tasks with optional filters.

        Args:
            status: Filter by status
            source: Filter by source
            include_done: Include completed tasks
            limit: Max tasks to return

        Returns:
            List of task records
        """
        query = (
            self.supabase.table("tasks")
            .select("*, emails(id, subject, from_address), meetings(id, title)")
            .eq("user_id", self.user_id)
        )

        if status:
            query = query.eq("status", status)
        elif not include_done:
            query = query.neq("status", "done")

        if source:
            query = query.eq("source", source)

        query = query.order("position").order("priority").limit(limit)

        result = query.execute()
        return result.data or []

    async def update_task(
        self,
        task_id: str,
        **updates: Any,
    ) -> Optional[Dict[str, Any]]:
        """Update a task.

        Args:
            task_id: Task UUID
            **updates: Fields to update

        Returns:
            Updated task record
        """
        # Filter allowed fields
        allowed_fields = {
            "title", "description", "status", "priority",
            "due_date", "due_time", "position", "delegated_to",
            "delegated_at", "calendar_event_id",
        }

        update_data = {k: v for k, v in updates.items() if k in allowed_fields and v is not None}

        if not update_data:
            return await self.get_task(task_id)

        # Handle status change to done
        if update_data.get("status") == "done":
            update_data["completed_at"] = datetime.utcnow().isoformat()

        result = (
            self.supabase.table("tasks")
            .update(update_data)
            .eq("id", task_id)
            .eq("user_id", self.user_id)
            .execute()
        )

        return result.data[0] if result.data else None

    async def delete_task(self, task_id: str) -> bool:
        """Delete a task.

        Args:
            task_id: Task UUID

        Returns:
            True if deleted
        """
        result = (
            self.supabase.table("tasks")
            .delete()
            .eq("id", task_id)
            .eq("user_id", self.user_id)
            .execute()
        )

        return bool(result.data)

    async def reorder_tasks(
        self,
        task_ids: List[str],
        status: TaskStatus = "todo",
    ) -> bool:
        """Reorder tasks by updating positions.

        Args:
            task_ids: List of task IDs in desired order
            status: Status column being reordered

        Returns:
            True if successful
        """
        for index, task_id in enumerate(task_ids):
            self.supabase.table("tasks").update({
                "position": index,
                "status": status,
            }).eq("id", task_id).eq("user_id", self.user_id).execute()

        return True

    async def delegate_task(
        self,
        task_id: str,
        delegate_to: str,
        message: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Delegate a task to someone.

        Args:
            task_id: Task UUID
            delegate_to: Email address of delegatee
            message: Optional message to include

        Returns:
            Updated task record
        """
        update_data = {
            "delegated_to": delegate_to,
            "delegated_at": datetime.utcnow().isoformat(),
            "status": "waiting",
        }

        result = (
            self.supabase.table("tasks")
            .update(update_data)
            .eq("id", task_id)
            .eq("user_id", self.user_id)
            .execute()
        )

        # TODO: Send delegation email via Gmail API

        return result.data[0] if result.data else None

    async def block_time_for_task(
        self,
        task_id: str,
        start_time: datetime,
        end_time: datetime,
    ) -> Optional[Dict[str, Any]]:
        """Create a calendar event for a task.

        Args:
            task_id: Task UUID
            start_time: Event start
            end_time: Event end

        Returns:
            Updated task with calendar_event_id
        """
        task = await self.get_task(task_id)
        if not task:
            return None

        # TODO: Create Google Calendar event via API
        # For now, just store the intent
        event_id = f"summit-task-{task_id}"

        result = (
            self.supabase.table("tasks")
            .update({"calendar_event_id": event_id})
            .eq("id", task_id)
            .execute()
        )

        return result.data[0] if result.data else None

    async def get_task_stats(self) -> Dict[str, int]:
        """Get task statistics for dashboard.

        Returns:
            Dict with task counts
        """
        today = date.today()

        # Todo count
        todo = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "todo")
            .execute()
        )

        # In progress count
        in_progress = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "in_progress")
            .execute()
        )

        # Done today
        today_start = datetime.combine(today, time.min)
        done_today = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "done")
            .gte("completed_at", today_start.isoformat())
            .execute()
        )

        # Overdue
        overdue = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .neq("status", "done")
            .lt("due_date", str(today))
            .execute()
        )

        # Waiting (delegated)
        waiting = (
            self.supabase.table("tasks")
            .select("id", count="exact")
            .eq("user_id", self.user_id)
            .eq("status", "waiting")
            .execute()
        )

        return {
            "todo_count": todo.count or 0,
            "in_progress_count": in_progress.count or 0,
            "done_today": done_today.count or 0,
            "overdue_count": overdue.count or 0,
            "delegated_waiting": waiting.count or 0,
        }

    async def get_tasks_from_email(self, email_id: str) -> List[Dict[str, Any]]:
        """Get all tasks created from a specific email.

        Args:
            email_id: Source email UUID

        Returns:
            List of task records
        """
        result = (
            self.supabase.table("tasks")
            .select("*")
            .eq("user_id", self.user_id)
            .eq("source_email_id", email_id)
            .execute()
        )

        return result.data or []
