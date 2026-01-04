'use client';

import { useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTasks } from '@/hooks/useTasks';
import { CreateTaskDialog } from '@/components/tasks/CreateTaskDialog';
import { DelegateTaskDialog } from '@/components/tasks/DelegateTaskDialog';
import { KanbanBoard } from '@/components/tasks/KanbanBoard';
import {
  Plus,
  CheckCircle2,
  Circle,
  Clock,
  Users,
  AlertTriangle,
  Loader2,
  Mail,
  Calendar,
  LayoutGrid,
  List,
} from 'lucide-react';
import { format } from 'date-fns';

type TaskStatus = 'todo' | 'in_progress' | 'done' | 'waiting';
type ViewMode = 'list' | 'kanban';

const statusConfig: Record<TaskStatus, { icon: React.ElementType; color: string; label: string }> = {
  todo: { icon: Circle, color: 'text-muted-foreground', label: 'To Do' },
  in_progress: { icon: Clock, color: 'text-accent', label: 'In Progress' },
  done: { icon: CheckCircle2, color: 'text-green-600 dark:text-green-400', label: 'Done' },
  waiting: { icon: Users, color: 'text-primary', label: 'Waiting' },
};

const priorityColors: Record<number, string> = {
  1: 'border-l-destructive',
  2: 'border-l-accent',
  3: 'border-l-yellow-500',
  4: 'border-l-green-500',
  5: 'border-l-muted',
};

export default function TasksPage() {
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [delegateDialogOpen, setDelegateDialogOpen] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  const { tasks, stats, isLoading, error, updateTask, deleteTask } = useTasks({
    includeDone: true,
  });

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    await updateTask(taskId, { status: newStatus });
  };

  const handleDelete = async (taskId: string) => {
    if (confirm('Are you sure you want to delete this task?')) {
      await deleteTask(taskId);
    }
  };

  const handleDelegate = (taskId: string) => {
    setSelectedTaskId(taskId);
    setDelegateDialogOpen(true);
  };

  const getNextStatus = (current: TaskStatus): TaskStatus => {
    const flow: Record<TaskStatus, TaskStatus> = {
      todo: 'in_progress',
      in_progress: 'done',
      done: 'todo',
      waiting: 'done',
    };
    return flow[current];
  };

  const selectedTask = tasks.find((t) => t.id === selectedTaskId);

  return (
    <ProtectedRoute>
      <DashboardLayout>
        {/* Page header */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Tasks</h1>
            <p className="text-muted-foreground">
              Manage your tasks and stay productive
            </p>
          </div>
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex rounded-lg border bg-card p-1">
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
                className={viewMode === 'list' ? 'bg-primary' : ''}
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'kanban' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('kanban')}
                className={viewMode === 'kanban' ? 'bg-primary' : ''}
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
            </div>
            <Button
              onClick={() => setCreateDialogOpen(true)}
              className="bg-primary hover:bg-primary/90"
            >
              <Plus className="mr-2 h-4 w-4" />
              New Task
            </Button>
          </div>
        </div>

        {/* Stats cards */}
        {stats && (
          <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-5">
            <Card className="hover:shadow-md">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">To Do</p>
                    <p className="text-2xl font-bold">{stats.todo_count}</p>
                  </div>
                  <Circle className="h-8 w-8 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">In Progress</p>
                    <p className="text-2xl font-bold">{stats.in_progress_count}</p>
                  </div>
                  <Clock className="h-8 w-8 text-accent" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Done Today</p>
                    <p className="text-2xl font-bold">{stats.done_today}</p>
                  </div>
                  <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Overdue</p>
                    <p className="text-2xl font-bold text-destructive">{stats.overdue_count}</p>
                  </div>
                  <AlertTriangle className="h-8 w-8 text-destructive" />
                </div>
              </CardContent>
            </Card>

            <Card className="hover:shadow-md">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">Delegated</p>
                    <p className="text-2xl font-bold">{stats.delegated_waiting}</p>
                  </div>
                  <Users className="h-8 w-8 text-primary" />
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Task views */}
        {viewMode === 'kanban' ? (
          <KanbanBoard
            tasks={tasks}
            isLoading={isLoading}
            onStatusChange={handleStatusChange}
            onDelete={handleDelete}
            onDelegate={handleDelegate}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>All Tasks</CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-accent" />
                </div>
              ) : error ? (
                <p className="py-8 text-center text-destructive">{error}</p>
              ) : tasks.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <p>No tasks found</p>
                  <Button
                    variant="link"
                    onClick={() => setCreateDialogOpen(true)}
                    className="mt-2"
                  >
                    Create your first task
                  </Button>
                </div>
              ) : (
                <ul className="space-y-2">
                  {tasks.map((task) => {
                    const StatusIcon = statusConfig[task.status].icon;
                    const isOverdue =
                      task.due_date &&
                      new Date(task.due_date) < new Date() &&
                      task.status !== 'done';

                    return (
                      <li
                        key={task.id}
                        className={`flex items-center gap-3 rounded-lg border-l-4 bg-card p-4 shadow-sm ${
                          priorityColors[task.priority]
                        }`}
                      >
                        {/* Status toggle */}
                        <button
                          onClick={() => handleStatusChange(task.id, getNextStatus(task.status))}
                          className="shrink-0"
                          title={`Mark as ${getNextStatus(task.status)}`}
                        >
                          <StatusIcon
                            className={`h-5 w-5 ${statusConfig[task.status].color}`}
                          />
                        </button>

                        {/* Task content */}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-medium ${
                              task.status === 'done'
                                ? 'text-muted-foreground line-through'
                                : ''
                            }`}
                          >
                            {task.title}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {/* Source indicator */}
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
                                className={`flex items-center gap-1 ${
                                  isOverdue ? 'text-destructive' : ''
                                }`}
                              >
                                <Clock className="h-3 w-3" />
                                {isOverdue ? 'Overdue: ' : 'Due: '}
                                {format(new Date(task.due_date), 'MMM d')}
                              </span>
                            )}

                            {/* Delegated to */}
                            {task.delegated_to && (
                              <span className="flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {task.delegated_to}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Priority badge */}
                        <span
                          className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${
                            task.priority === 1
                              ? 'bg-destructive/10 text-destructive'
                              : task.priority === 2
                              ? 'bg-accent/10 text-accent-foreground'
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          P{task.priority}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        )}

        {/* Create Task Dialog */}
        <CreateTaskDialog
          open={createDialogOpen}
          onOpenChange={setCreateDialogOpen}
        />

        {/* Delegate Task Dialog */}
        {selectedTask && (
          <DelegateTaskDialog
            open={delegateDialogOpen}
            onOpenChange={setDelegateDialogOpen}
            taskId={selectedTask.id}
            taskTitle={selectedTask.title}
          />
        )}
      </DashboardLayout>
    </ProtectedRoute>
  );
}
