'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  CheckCircle2,
  Circle,
  Clock,
  Users,
  MoreHorizontal,
  Mail,
  Calendar,
  Trash2,
  Play,
  Send,
  Loader2,
} from 'lucide-react';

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

interface TaskListViewProps {
  tasks: Task[];
  isLoading?: boolean;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onDelete: (taskId: string) => void;
  onDelegate: (taskId: string) => void;
  onBlockTime?: (taskId: string) => void;
  onTaskClick?: (taskId: string) => void;
}

const statusConfig: Record<TaskStatus, { icon: React.ElementType; color: string; label: string }> = {
  todo: { icon: Circle, color: 'text-muted-foreground hover:text-foreground', label: 'To Do' },
  in_progress: { icon: Clock, color: 'text-accent hover:text-accent/90', label: 'In Progress' },
  done: { icon: CheckCircle2, color: 'text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300', label: 'Done' },
  waiting: { icon: Users, color: 'text-primary hover:text-primary/90', label: 'Waiting' },
};

const priorityConfig: Record<number, { border: string; badge: string; label: string }> = {
  1: { border: 'border-l-destructive', badge: 'bg-destructive/10 text-destructive', label: 'Urgent' },
  2: { border: 'border-l-accent', badge: 'bg-accent/10 text-accent-foreground', label: 'High' },
  3: { border: 'border-l-yellow-500', badge: 'bg-yellow-100 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-400', label: 'Normal' },
  4: { border: 'border-l-green-500', badge: 'bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400', label: 'Low' },
  5: { border: 'border-l-muted', badge: 'bg-muted text-muted-foreground', label: 'Someday' },
};

export function TaskListView({
  tasks,
  isLoading = false,
  onStatusChange,
  onDelete,
  onDelegate,
  onBlockTime,
  onTaskClick,
}: TaskListViewProps) {
  const [hoveredTask, setHoveredTask] = useState<string | null>(null);

  const getNextStatus = (current: TaskStatus): TaskStatus => {
    const flow: Record<TaskStatus, TaskStatus> = {
      todo: 'in_progress',
      in_progress: 'done',
      done: 'todo',
      waiting: 'done',
    };
    return flow[current];
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <p>No tasks to display</p>
      </div>
    );
  }

  // Group tasks by status for display
  const groupedTasks = tasks.reduce((acc, task) => {
    if (!acc[task.status]) {
      acc[task.status] = [];
    }
    acc[task.status].push(task);
    return acc;
  }, {} as Record<TaskStatus, Task[]>);

  const statusOrder: TaskStatus[] = ['todo', 'in_progress', 'waiting', 'done'];

  return (
    <div className="space-y-6">
      {statusOrder.map((status) => {
        const statusTasks = groupedTasks[status] || [];
        if (statusTasks.length === 0) return null;

        const StatusIcon = statusConfig[status].icon;

        return (
          <div key={status}>
            <div className="mb-3 flex items-center gap-2">
              <StatusIcon className={`h-5 w-5 ${statusConfig[status].color}`} />
              <h3 className="font-medium text-foreground">{statusConfig[status].label}</h3>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                {statusTasks.length}
              </span>
            </div>

            <div className="space-y-2">
              {statusTasks.map((task) => {
                const TaskStatusIcon = statusConfig[task.status].icon;
                const isOverdue =
                  task.due_date &&
                  new Date(task.due_date) < new Date() &&
                  task.status !== 'done';
                const isHovered = hoveredTask === task.id;

                return (
                  <Card
                    key={task.id}
                    className={`border-l-4 ${priorityConfig[task.priority].border} transition-shadow hover:shadow-md`}
                    onMouseEnter={() => setHoveredTask(task.id)}
                    onMouseLeave={() => setHoveredTask(null)}
                  >
                    <div className="flex items-center gap-3 p-4">
                      {/* Status toggle */}
                      <button
                        onClick={() => onStatusChange(task.id, getNextStatus(task.status))}
                        className={`shrink-0 transition-colors ${statusConfig[task.status].color}`}
                        disabled={task.status === 'done'}
                        title={`Mark as ${getNextStatus(task.status)}`}
                      >
                        <TaskStatusIcon className="h-5 w-5" />
                      </button>

                      {/* Task content */}
                      <div
                        className="min-w-0 flex-1 cursor-pointer"
                        onClick={() => onTaskClick?.(task.id)}
                      >
                        <p
                          className={`font-medium ${
                            task.status === 'done' ? 'text-muted-foreground line-through' : ''
                          }`}
                        >
                          {task.title}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                          {/* Source */}
                          {task.source === 'email' && (
                            <span className="flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              From email
                            </span>
                          )}
                          {task.source === 'meeting' && (
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              From meeting
                            </span>
                          )}

                          {/* Due date */}
                          {task.due_date && (
                            <span
                              className={`flex items-center gap-1 ${isOverdue ? 'font-medium text-destructive' : ''}`}
                            >
                              <Clock className="h-3 w-3" />
                              {isOverdue ? 'Overdue: ' : 'Due: '}
                              {format(new Date(task.due_date), 'MMM d')}
                            </span>
                          )}

                          {/* Delegated */}
                          {task.delegated_to && (
                            <span className="flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {task.delegated_to.split('@')[0]}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Priority badge */}
                      <span
                        className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${priorityConfig[task.priority].badge}`}
                      >
                        P{task.priority}
                      </span>

                      {/* Actions */}
                      <div className={`shrink-0 transition-opacity ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {task.status === 'todo' && (
                              <DropdownMenuItem onClick={() => onStatusChange(task.id, 'in_progress')}>
                                <Play className="mr-2 h-4 w-4" />
                                Start
                              </DropdownMenuItem>
                            )}
                            {task.status !== 'waiting' && (
                              <DropdownMenuItem onClick={() => onDelegate(task.id)}>
                                <Send className="mr-2 h-4 w-4" />
                                Delegate
                              </DropdownMenuItem>
                            )}
                            {onBlockTime && (
                              <DropdownMenuItem onClick={() => onBlockTime(task.id)}>
                                <Calendar className="mr-2 h-4 w-4" />
                                Block Time
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => onDelete(task.id)}
                              className="text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
