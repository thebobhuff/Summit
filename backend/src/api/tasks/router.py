"""Tasks API endpoints."""

from datetime import date, datetime, time
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from src.core.auth import CurrentUser, get_current_user
from src.services.task_service import TaskService

router = APIRouter()


class TaskCreate(BaseModel):
    """Request to create a task."""

    title: str
    description: Optional[str] = None
    priority: int = Field(default=3, ge=1, le=5)
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    source_email_id: Optional[str] = None
    source_meeting_id: Optional[str] = None


class TaskFromEmail(BaseModel):
    """Request to create task from email."""

    email_id: str
    title: str
    description: Optional[str] = None
    priority: int = Field(default=3, ge=1, le=5)
    due_date: Optional[date] = None


class TaskUpdate(BaseModel):
    """Request to update a task."""

    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[Literal["todo", "in_progress", "done", "waiting"]] = None
    priority: Optional[int] = Field(default=None, ge=1, le=5)
    due_date: Optional[date] = None
    due_time: Optional[time] = None
    position: Optional[int] = None


class TaskDelegate(BaseModel):
    """Request to delegate a task."""

    delegate_to: str
    message: Optional[str] = None


class TaskTimeBlock(BaseModel):
    """Request to block time for a task."""

    start_time: datetime
    end_time: datetime


class TaskReorder(BaseModel):
    """Request to reorder tasks."""

    task_ids: List[str]
    status: Literal["todo", "in_progress", "done", "waiting"] = "todo"


@router.post("")
async def create_task(
    task: TaskCreate,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Create a new task."""
    task_service = TaskService(current_user.id)

    source = "manual"
    if task.source_email_id:
        source = "email"
    elif task.source_meeting_id:
        source = "meeting"

    result = await task_service.create_task(
        title=task.title,
        description=task.description,
        priority=task.priority,
        due_date=task.due_date,
        due_time=task.due_time,
        source=source,
        source_email_id=task.source_email_id,
        source_meeting_id=task.source_meeting_id,
    )

    return {"success": True, "data": result}


@router.post("/from-email")
async def create_task_from_email(
    request: TaskFromEmail,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Create a task linked to an email."""
    task_service = TaskService(current_user.id)

    try:
        result = await task_service.create_task_from_email(
            email_id=request.email_id,
            title=request.title,
            description=request.description,
            priority=request.priority,
            due_date=request.due_date,
        )
        return {"success": True, "data": result}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("")
async def list_tasks(
    status: Optional[Literal["todo", "in_progress", "done", "waiting"]] = Query(None),
    source: Optional[Literal["manual", "email", "meeting"]] = Query(None),
    include_done: bool = Query(False),
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """List tasks with optional filters."""
    task_service = TaskService(current_user.id)

    tasks = await task_service.list_tasks(
        status=status,
        source=source,
        include_done=include_done,
    )

    return {"success": True, "data": tasks}


@router.get("/stats")
async def get_task_stats(
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get task statistics."""
    task_service = TaskService(current_user.id)
    stats = await task_service.get_task_stats()

    return {"success": True, "data": stats}


@router.get("/from-email/{email_id}")
async def get_tasks_from_email(
    email_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get all tasks created from a specific email."""
    task_service = TaskService(current_user.id)
    tasks = await task_service.get_tasks_from_email(email_id)

    return {"success": True, "data": tasks}


@router.get("/{task_id}")
async def get_task(
    task_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Get a specific task."""
    task_service = TaskService(current_user.id)
    task = await task_service.get_task(task_id)

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    return {"success": True, "data": task}


@router.patch("/{task_id}")
async def update_task(
    task_id: str,
    update: TaskUpdate,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Update a task."""
    task_service = TaskService(current_user.id)

    result = await task_service.update_task(
        task_id=task_id,
        **update.model_dump(exclude_none=True),
    )

    if not result:
        raise HTTPException(status_code=404, detail="Task not found")

    return {"success": True, "data": result}


@router.delete("/{task_id}")
async def delete_task(
    task_id: str,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Delete a task."""
    task_service = TaskService(current_user.id)
    deleted = await task_service.delete_task(task_id)

    if not deleted:
        raise HTTPException(status_code=404, detail="Task not found")

    return {"success": True, "message": "Task deleted"}


@router.post("/{task_id}/delegate")
async def delegate_task(
    task_id: str,
    delegation: TaskDelegate,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Delegate a task to someone."""
    task_service = TaskService(current_user.id)

    result = await task_service.delegate_task(
        task_id=task_id,
        delegate_to=delegation.delegate_to,
        message=delegation.message,
    )

    if not result:
        raise HTTPException(status_code=404, detail="Task not found")

    return {"success": True, "data": result}


@router.post("/{task_id}/block-time")
async def block_time_for_task(
    task_id: str,
    time_block: TaskTimeBlock,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Block time on calendar for a task."""
    task_service = TaskService(current_user.id)

    result = await task_service.block_time_for_task(
        task_id=task_id,
        start_time=time_block.start_time,
        end_time=time_block.end_time,
    )

    if not result:
        raise HTTPException(status_code=404, detail="Task not found")

    return {"success": True, "data": result}


@router.post("/reorder")
async def reorder_tasks(
    reorder: TaskReorder,
    current_user: CurrentUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Reorder tasks by updating positions."""
    task_service = TaskService(current_user.id)

    success = await task_service.reorder_tasks(
        task_ids=reorder.task_ids,
        status=reorder.status,
    )

    return {"success": success}
