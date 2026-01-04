"""Task-related Pydantic models."""

from datetime import date, datetime, time
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import Field

from src.models.base import DatabaseModel, PaginatedResponse, SummitBaseModel


TaskStatus = Literal["todo", "in_progress", "done", "waiting"]
TaskSource = Literal["manual", "email", "meeting"]


class Task(DatabaseModel):
    """Task entity from database."""

    user_id: UUID
    title: str
    description: Optional[str] = None
    status: TaskStatus = "todo"
    priority: int = Field(default=3, ge=1, le=5)
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    source: TaskSource = "manual"
    source_email_id: Optional[UUID] = None
    source_meeting_id: Optional[UUID] = None
    delegated_to: Optional[str] = None
    delegated_at: Optional[datetime] = None
    calendar_event_id: Optional[str] = None
    position: int = 0
    completed_at: Optional[datetime] = None


class TaskCreate(SummitBaseModel):
    """Request model for creating a task."""

    title: str
    description: Optional[str] = None
    priority: int = Field(default=3, ge=1, le=5)
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    source: TaskSource = "manual"
    source_email_id: Optional[UUID] = None
    source_meeting_id: Optional[UUID] = None


class TaskUpdate(SummitBaseModel):
    """Request model for updating a task."""

    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[TaskStatus] = None
    priority: Optional[int] = Field(default=None, ge=1, le=5)
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    position: Optional[int] = None


class TaskSummary(SummitBaseModel):
    """Summarized task for list views."""

    id: UUID
    title: str
    status: TaskStatus
    priority: int
    due_date: Optional[date]
    source: TaskSource
    delegated_to: Optional[str]


class TaskListResponse(PaginatedResponse):
    """Paginated list of tasks."""

    data: List[TaskSummary]


class TaskDelegation(SummitBaseModel):
    """Request to delegate a task."""

    delegated_to: str  # Email address
    message: Optional[str] = None


class TaskTimeBlock(SummitBaseModel):
    """Request to block time for a task on calendar."""

    start_time: datetime
    end_time: datetime
    title: Optional[str] = None


class TaskStats(SummitBaseModel):
    """Task statistics for dashboard."""

    todo_count: int
    in_progress_count: int
    done_today: int
    overdue_count: int
    delegated_waiting: int
