'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';

type TaskStatus = 'todo' | 'in_progress' | 'done' | 'waiting';
type TaskSource = 'manual' | 'email' | 'meeting';

interface Task {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: number;
  due_date: string | null;
  due_time: string | null;
  source: TaskSource;
  source_email_id: string | null;
  source_meeting_id: string | null;
  delegated_to: string | null;
  delegated_at: string | null;
  calendar_event_id: string | null;
  position: number;
  created_at: string;
  completed_at: string | null;
  emails?: {
    id: string;
    subject: string | null;
    from_address: string;
  } | null;
  meetings?: {
    id: string;
    title: string;
  } | null;
}

interface TaskStats {
  todo_count: number;
  in_progress_count: number;
  done_today: number;
  overdue_count: number;
  delegated_waiting: number;
}

interface CreateTaskData {
  title: string;
  description?: string;
  priority?: number;
  due_date?: string;
  due_time?: string;
  source_email_id?: string;
  source_meeting_id?: string;
}

interface CreateTaskFromEmailData {
  email_id: string;
  title: string;
  description?: string;
  priority?: number;
  due_date?: string;
}

interface UpdateTaskData {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: number;
  due_date?: string;
  due_time?: string;
  position?: number;
}

interface UseTasksOptions {
  status?: TaskStatus;
  source?: TaskSource;
  includeDone?: boolean;
}

interface UseTasksReturn {
  tasks: Task[];
  stats: TaskStats | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  createTask: (data: CreateTaskData) => Promise<Task | null>;
  createTaskFromEmail: (data: CreateTaskFromEmailData) => Promise<Task | null>;
  updateTask: (taskId: string, data: UpdateTaskData) => Promise<Task | null>;
  deleteTask: (taskId: string) => Promise<boolean>;
  delegateTask: (taskId: string, delegateTo: string, message?: string) => Promise<Task | null>;
  reorderTasks: (taskIds: string[], status?: TaskStatus) => Promise<boolean>;
}

export function useTasks(options: UseTasksOptions = {}): UseTasksReturn {
  const { status, source, includeDone = false } = options;

  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<TaskStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch tasks
  const fetchTasks = useCallback(async () => {
    try {
      setError(null);
      const params = new URLSearchParams();

      if (status) {
        params.append('status', status);
      }
      if (source) {
        params.append('source', source);
      }
      if (includeDone) {
        params.append('include_done', 'true');
      }

      const queryString = params.toString();
      const response = await api.get<{ success: boolean; data: Task[] }>(
        `/api/tasks${queryString ? `?${queryString}` : ''}`
      );

      if (response.success) {
        setTasks(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch tasks');
    }
  }, [status, source, includeDone]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get<{ success: boolean; data: TaskStats }>(
        '/api/tasks/stats'
      );
      if (response.success) {
        setStats(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch task stats:', err);
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    setIsLoading(true);
    Promise.all([fetchTasks(), fetchStats()]).finally(() => setIsLoading(false));
  }, [fetchTasks, fetchStats]);

  // Real-time updates via Supabase
  useEffect(() => {
    const supabase = getSupabaseClient();

    const channel = supabase
      .channel('task-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks' },
        () => {
          fetchTasks();
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchTasks, fetchStats]);

  // Create task
  const createTask = useCallback(async (data: CreateTaskData): Promise<Task | null> => {
    try {
      const response = await api.post<{ success: boolean; data: Task }>(
        '/api/tasks',
        data
      );

      if (response.success) {
        fetchTasks();
        fetchStats();
        return response.data;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
      return null;
    }
  }, [fetchTasks, fetchStats]);

  // Create task from email
  const createTaskFromEmail = useCallback(async (data: CreateTaskFromEmailData): Promise<Task | null> => {
    try {
      const response = await api.post<{ success: boolean; data: Task }>(
        '/api/tasks/from-email',
        data
      );

      if (response.success) {
        fetchTasks();
        fetchStats();
        return response.data;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task from email');
      return null;
    }
  }, [fetchTasks, fetchStats]);

  // Update task
  const updateTask = useCallback(async (taskId: string, data: UpdateTaskData): Promise<Task | null> => {
    try {
      const response = await api.patch<{ success: boolean; data: Task }>(
        `/api/tasks/${taskId}`,
        data
      );

      if (response.success) {
        // Optimistic update
        setTasks((prev) =>
          prev.map((task) =>
            task.id === taskId ? { ...task, ...data } : task
          )
        );
        fetchStats();
        return response.data;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update task');
      fetchTasks();
      return null;
    }
  }, [fetchTasks, fetchStats]);

  // Delete task
  const deleteTask = useCallback(async (taskId: string): Promise<boolean> => {
    try {
      const response = await api.delete<{ success: boolean }>(
        `/api/tasks/${taskId}`
      );

      if (response.success) {
        // Optimistic update
        setTasks((prev) => prev.filter((task) => task.id !== taskId));
        fetchStats();
        return true;
      }
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete task');
      return false;
    }
  }, [fetchStats]);

  // Delegate task
  const delegateTask = useCallback(async (
    taskId: string,
    delegateTo: string,
    message?: string
  ): Promise<Task | null> => {
    try {
      const response = await api.post<{ success: boolean; data: Task }>(
        `/api/tasks/${taskId}/delegate`,
        { delegate_to: delegateTo, message }
      );

      if (response.success) {
        fetchTasks();
        fetchStats();
        return response.data;
      }
      return null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delegate task');
      return null;
    }
  }, [fetchTasks, fetchStats]);

  // Reorder tasks
  const reorderTasks = useCallback(async (
    taskIds: string[],
    status: TaskStatus = 'todo'
  ): Promise<boolean> => {
    try {
      const response = await api.post<{ success: boolean }>(
        '/api/tasks/reorder',
        { task_ids: taskIds, status }
      );

      if (response.success) {
        fetchTasks();
        return true;
      }
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reorder tasks');
      return false;
    }
  }, [fetchTasks]);

  return {
    tasks,
    stats,
    isLoading,
    error,
    refetch: fetchTasks,
    createTask,
    createTaskFromEmail,
    updateTask,
    deleteTask,
    delegateTask,
    reorderTasks,
  };
}

// Hook for getting tasks linked to a specific email
export function useEmailTasks(emailId: string) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    if (!emailId) return;

    try {
      setError(null);
      const response = await api.get<{ success: boolean; data: Task[] }>(
        `/api/tasks/from-email/${emailId}`
      );

      if (response.success) {
        setTasks(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch email tasks');
    } finally {
      setIsLoading(false);
    }
  }, [emailId]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  return { tasks, isLoading, error, refetch: fetchTasks };
}
