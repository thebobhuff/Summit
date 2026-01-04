'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, endpoints } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';

interface NextMeeting {
  id: string;
  title: string;
  start_time: string;
  minutes_until: number;
  attendee_count: number;
  meeting_link: string | null;
}

interface UseNextMeetingReturn {
  meeting: NextMeeting | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export function useNextMeeting(): UseNextMeetingReturn {
  const [meeting, setMeeting] = useState<NextMeeting | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchNextMeeting = useCallback(async () => {
    try {
      setError(null);
      const response = await api.get<{ success: boolean; data: NextMeeting | null }>(
        endpoints.briefing.refresh.replace('/refresh', '/next-meeting')
      );
      if (response.success) {
        setMeeting(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch next meeting');
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchNextMeeting().finally(() => setIsLoading(false));
  }, [fetchNextMeeting]);

  // Update countdown every minute
  useEffect(() => {
    if (!meeting) return;

    const interval = setInterval(() => {
      setMeeting((prev) => {
        if (!prev) return null;
        const newMinutesUntil = Math.max(0, prev.minutes_until - 1);
        return { ...prev, minutes_until: newMinutesUntil };
      });
    }, 60000);

    return () => clearInterval(interval);
  }, [meeting]);

  // Real-time updates
  useEffect(() => {
    const supabase = getSupabaseClient();

    const channel = supabase
      .channel('next-meeting')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'meetings' },
        () => {
          fetchNextMeeting();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchNextMeeting]);

  return {
    meeting,
    isLoading,
    error,
    refetch: fetchNextMeeting,
  };
}
