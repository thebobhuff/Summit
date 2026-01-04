import { useState, useEffect, useCallback } from 'react';
import { api, endpoints } from '@/lib/api';

export interface CalendarEvent {
  id: string;
  google_event_id: string;
  user_id: string;
  title: string | null;
  summary: string | null;
  description: string | null;
  location: string | null;
  start_time: string;
  end_time: string;
  is_all_day: boolean;
  status: string;
  organizer_email: string | null;
  organizer_name: string | null;
  attendees: string[];
  is_recurring: boolean;
  recurrence_rule: string | null;
  has_conflicts: boolean;
  created_at: string;
  updated_at: string;
}

interface CalendarResponse {
  success: boolean;
  data: CalendarEvent[];
  range?: {
    start: string;
    end: string;
  };
}

interface SyncResponse {
  success: boolean;
  data: {
    total: number;
    new: number;
    updated: number;
    deleted: number;
  };
  message: string;
}

export function useCalendar(initialStartDate?: Date, initialEndDate?: Date) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<Date>(
    initialStartDate || new Date()
  );
  const [endDate, setEndDate] = useState<Date>(
    initialEndDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  );

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
      });

      const response = await api.get<CalendarResponse>(
        `${endpoints.calendar.events}?${params.toString()}`
      );

      if (response.success) {
        setEvents(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch events');
      console.error('Error fetching calendar events:', err);
    } finally {
      setIsLoading(false);
    }
  }, [startDate, endDate]);

  const syncCalendar = useCallback(async (daysAhead: number = 14) => {
    setIsSyncing(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        days_ahead: daysAhead.toString(),
      });

      const response = await api.post<SyncResponse>(
        `${endpoints.calendar.sync}?${params.toString()}`
      );

      if (response.success) {
        // Refresh events after sync
        await fetchEvents();
        return response.data;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync calendar');
      console.error('Error syncing calendar:', err);
    } finally {
      setIsSyncing(false);
    }
  }, [fetchEvents]);

  const getTodayEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get<{ success: boolean; data: CalendarEvent[] }>(
        endpoints.calendar.today
      );

      if (response.success) {
        return response.data;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch today\'s events');
      console.error('Error fetching today\'s events:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const goToToday = useCallback(() => {
    const today = new Date();
    setStartDate(today);
    setEndDate(new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000));
  }, []);

  const goToPreviousWeek = useCallback(() => {
    setStartDate(new Date(startDate.getTime() - 7 * 24 * 60 * 60 * 1000));
    setEndDate(new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000));
  }, [startDate, endDate]);

  const goToNextWeek = useCallback(() => {
    setStartDate(new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000));
    setEndDate(new Date(endDate.getTime() + 7 * 24 * 60 * 60 * 1000));
  }, [startDate, endDate]);

  const setDateRange = useCallback((start: Date, end: Date) => {
    setStartDate(start);
    setEndDate(end);
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  return {
    events,
    isLoading,
    isSyncing,
    error,
    startDate,
    endDate,
    fetchEvents,
    syncCalendar,
    getTodayEvents,
    goToToday,
    goToPreviousWeek,
    goToNextWeek,
    setDateRange,
  };
}
