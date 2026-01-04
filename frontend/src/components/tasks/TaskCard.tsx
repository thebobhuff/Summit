'use client';

import { useState } from 'react';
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
  Pause,
  Send,
} from 'lucide-react';
import { format } from 'date-fns';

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
  emails?: { id: string; subject: string | null } | null;
  meetings?: { id: string; title: string } | null;
}

interface TaskCardProps {
  task: Task;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
  onDelete: (taskId: string) => void;
  onDelegate: (taskId: string) => void;
  onBlockTime?: (taskId: string) => void;
  isDragging?: boolean;
}

const statusConfig: Record<TaskStatus, { icon: React.ElementType; color: string }> = {
  todo: { icon: Circle, color: 'text-muted-foreground hover:text-foreground' },
  in_progress: { icon: Clock, color: 'text-accent hover:text-accent/80' },
  done: { icon: CheckCircle2, color: 'text-green-600 dark:text-green-400 hover:text-green-700' },
  waiting: { icon: Users, color: 'text-primary hover:text-primary/80' },
};

const priorityColors: Record<number, { border: string; badge: string }> = {
  1: { border: 'border-l-destructive', badge: 'bg-destructive/10 text-destructive' },
  2: { border: 'border-l-accent', badge: 'bg-accent/10 text-accent' },
  3: { border: 'border-l-yellow-500', badge: 'bg-yellow-500/10 text-yellow-600 dark:text-yellow-400' },
  4: { border: 'border-l-green-500', badge: 'bg-green-500/10 text-green-600 dark:text-green-400' },
  5: { border: 'border-l-muted', badge: 'bg-muted text-muted-foreground' },
};

export function TaskCard({
  task,
  onStatusChange,
  onDelete,
  onDelegate,
  onBlockTime,
  isDragging = false,
}: TaskCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const StatusIcon = statusConfig[task.status].icon;

  const isOverdue =
    task.due_date &&
    new Date(task.due_date) < new Date() &&
    task.status !== 'done';

  const getNextStatus = (): TaskStatus | null => {
    switch (task.status) {
      case 'todo':
        return 'in_progress';
      case 'in_progress':
        return 'done';
      case 'waiting':
        return 'done';
      default:
        return null;
    }
  };

  const handleStatusClick = () => {
    const next = getNextStatus();
    if (next) {
      onStatusChange(task.id, next);
    }
  };

  return (
    <Card
      className={`border-l-4 ${priorityColors[task.priority].border} ${
        isDragging ? 'opacity-50 shadow-lg' : ''
      } transition-shadow hover:shadow-md`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="p-3">
        <div className="flex items-start gap-3">
          {/* Status toggle */}
          <button
            onClick={handleStatusClick}
            className={`mt-0.5 shrink-0 transition-colors ${statusConfig[task.status].color}`}
            disabled={task.status === 'done'}
            title={
              getNextStatus()
                ? `Mark as ${getNextStatus()}`
                : 'Task completed'
            }
          >
            <StatusIcon className="h-5 w-5" />
          </button>

          {/* Content */}
          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-medium ${
                task.status === 'done' ? 'text-muted-foreground line-through' : ''
              }`}
            >
              {task.title}
            </p>

            {/* Meta info */}
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {/* Source */}
              {task.source === 'email' && (
                <span className="flex items-center gap-1" title="Created from email">
                  <Mail className="h-3 w-3" />
                </span>
              )}
              {task.source === 'meeting' && (
                <span className="flex items-center gap-1" title="Created from meeting">
                  <Calendar className="h-3 w-3" />
                </span>
              )}

              {/* Due date */}
              {task.due_date && (
                <span
                  className={`flex items-center gap-1 ${isOverdue ? 'font-medium text-destructive' : ''}`}
                >
                  <Clock className="h-3 w-3" />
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

          {/* Actions */}
          <div className={`shrink-0 transition-opacity ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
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
                {task.status === 'in_progress' && (
                  <>
                    <DropdownMenuItem onClick={() => onStatusChange(task.id, 'done')}>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Complete
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => onStatusChange(task.id, 'todo')}>
                      <Pause className="mr-2 h-4 w-4" />
                      Pause
                    </DropdownMenuItem>
                  </>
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

        {/* Priority badge */}
        <div className="mt-2 flex justify-end">
          <span className={`rounded px-1.5 py-0.5 text-xs ${priorityColors[task.priority].badge}`}>
            P{task.priority}
          </span>
        </div>
      </div>
    </Card>
  );
}
