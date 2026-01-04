'use client';

import { useState } from 'react';
import { TaskCard } from './TaskCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Circle, Clock, CheckCircle2, Users, Loader2 } from 'lucide-react';

type TaskStatus = 'todo' | 'in_progress' | 'done' | 'waiting';
type TaskSource = 'manual' | 'email' | 'meeting';

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: number;
  due_date: string | null;
  due_time: string | null;
  source: TaskSource;
  delegated_to: string | null;
  position: number;
  emails?: { id: string; subject: string | null } | null;
  meetings?: { id: string; title: string } | null;
}

interface KanbanBoardProps {
  tasks: Task[];
  isLoading?: boolean;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onDelete: (taskId: string) => void;
  onDelegate: (taskId: string) => void;
  onBlockTime?: (taskId: string) => void;
}

const columns: { status: TaskStatus; label: string; icon: React.ElementType; color: string }[] = [
  { status: 'todo', label: 'To Do', icon: Circle, color: 'text-muted-foreground' },
  { status: 'in_progress', label: 'In Progress', icon: Clock, color: 'text-accent' },
  { status: 'waiting', label: 'Waiting', icon: Users, color: 'text-primary' },
  { status: 'done', label: 'Done', icon: CheckCircle2, color: 'text-green-600 dark:text-green-400' },
];

export function KanbanBoard({
  tasks,
  isLoading = false,
  onStatusChange,
  onDelete,
  onDelegate,
  onBlockTime,
}: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  // Group tasks by status
  const tasksByStatus = columns.reduce((acc, col) => {
    acc[col.status] = tasks
      .filter((t) => t.status === col.status)
      .sort((a, b) => a.position - b.position);
    return acc;
  }, {} as Record<TaskStatus, Task[]>);

  const handleDragStart = (e: React.DragEvent, taskId: string) => {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', taskId);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  const handleDragOver = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverColumn(status);
  };

  const handleDragLeave = () => {
    setDragOverColumn(null);
  };

  const handleDrop = (e: React.DragEvent, status: TaskStatus) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain');

    if (taskId && taskId !== draggedTaskId) {
      return;
    }

    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== status) {
      onStatusChange(taskId, status);
    }

    setDraggedTaskId(null);
    setDragOverColumn(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
      {columns.map((column) => {
        const Icon = column.icon;
        const columnTasks = tasksByStatus[column.status];
        const isDropTarget = dragOverColumn === column.status;

        return (
          <Card
            key={column.status}
            className={`min-h-[400px] transition-colors ${
              isDropTarget ? 'ring-2 ring-accent ring-offset-2' : ''
            }`}
            onDragOver={(e) => handleDragOver(e, column.status)}
            onDragLeave={handleDragLeave}
            onDrop={(e) => handleDrop(e, column.status)}
          >
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-sm font-medium">
                <span className="flex items-center gap-2">
                  <Icon className={`h-4 w-4 ${column.color}`} />
                  {column.label}
                </span>
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                  {columnTasks.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {columnTasks.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No tasks
                </p>
              ) : (
                columnTasks.map((task) => (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, task.id)}
                    onDragEnd={handleDragEnd}
                    className="cursor-grab active:cursor-grabbing"
                  >
                    <TaskCard
                      task={task}
                      onStatusChange={onStatusChange}
                      onDelete={onDelete}
                      onDelegate={onDelegate}
                      onBlockTime={onBlockTime}
                      isDragging={draggedTaskId === task.id}
                    />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
