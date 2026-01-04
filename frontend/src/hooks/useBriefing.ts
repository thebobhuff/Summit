'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, endpoints } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';
import { useAuth } from '@/providers/AuthProvider';

interface EmailStats {
  total_unread: number;
  focus_count: number;
  review_count: number;
  today_received: number;
}

interface TaskStats {
  todo_count: number;
  in_progress_count: number;
  done_today: number;
  overdue_count: number;
  delegated_waiting: number;
}

interface Meeting {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  is_all_day: boolean;
  meeting_link: string | null;
  attendee_count: number;
  has_conflict: boolean;
}

interface NextMeeting {
  id: string;
  title: string;
  start_time: string;
  minutes_until: number;
  attendee_count: number;
  meeting_link: string | null;
}

interface FocusEmail {
  id: string;
  gmail_id: string;
  from_address: string;
  from_name: string | null;
  subject: string | null;
  snippet: string | null;
  received_at: string;
}

interface Conflict {
  meeting_id: string;
  conflicting_with: string;
  overlap_start: string;
  overlap_end: string;
  overlap_minutes: number;
}

export interface BriefingData {
  generated_at: string;
  greeting: string;
  summary: string;
  email_stats: EmailStats;
  focus_emails: FocusEmail[];
  today_meetings: Meeting[];
  next_meeting: NextMeeting | null;
  conflicts_count: number;
  conflicts: Conflict[];
  task_stats: TaskStats;
}

interface UseBriefingReturn {
  briefing: BriefingData | null;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  isRefreshing: boolean;
}

export function useBriefing(): UseBriefingReturn {
  const { session, loading: authLoading } = useAuth();
  const [briefing, setBriefing] = useState<BriefingData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchBriefing = useCallback(async () => {
    try {
      setError(null);
      const response = await api.get<{ success: boolean; data: BriefingData }>(
        endpoints.briefing.today
      );
      if (response.success) {
        setBriefing(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch briefing');
    }
  }, []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      setError(null);
      const response = await api.post<{ success: boolean; data: BriefingData }>(
        endpoints.briefing.refresh
      );
      if (response.success) {
        setBriefing(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to refresh briefing');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  // Initial fetch - wait for auth to be ready
  useEffect(() => {
    if (authLoading) {
      return; // Wait for auth to finish loading
    }

    if (!session) {
      setError('Not authenticated');
      setIsLoading(false);
      return;
    }

    fetchBriefing().finally(() => setIsLoading(false));
  }, [fetchBriefing, session, authLoading]);

  // Real-time updates via Supabase
  useEffect(() => {
    const supabase = getSupabaseClient();

    // Subscribe to email changes
    const emailChannel = supabase
      .channel('briefing-emails')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'emails' },
        () => {
          // Refresh briefing when emails change
          fetchBriefing();
        }
      )
      .subscribe();

    // Subscribe to meeting changes
    const meetingChannel = supabase
      .channel('briefing-meetings')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'meetings' },
        () => {
          // Refresh briefing when meetings change
          fetchBriefing();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(emailChannel);
      supabase.removeChannel(meetingChannel);
    };
  }, [fetchBriefing]);

  return {
    briefing,
    isLoading,
    error,
    refresh,
    isRefreshing,
  };
}
