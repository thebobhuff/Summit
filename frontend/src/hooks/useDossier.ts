'use client';

import { useCallback, useState } from 'react';
import { api } from '@/lib/api';

interface AttendeeProfile {
  name: string;
  role?: string;
  relationship_notes?: string;
  recent_interactions?: string;
  pending_items?: string[];
}

interface DiscussionTopic {
  topic: string;
  context: string;
  suggested_approach?: string;
}

interface DossierData {
  summary: string;
  key_talking_points: string[];
  attendee_profiles: AttendeeProfile[];
  discussion_topics: DiscussionTopic[];
  potential_risks: string[];
  opportunities: string[];
  preparation_checklist: string[];
}

interface MeetingData {
  id: string;
  title: string;
  start_time: string;
  end_time?: string;
  location?: string;
}

interface DossierResult {
  dossier: DossierData;
  meeting?: MeetingData;
  cached: boolean;
  generated_at: string;
}

interface UpcomingDossier {
  meeting: MeetingData;
  dossier: DossierData;
  generated_at: string;
}

interface UseDossierReturn {
  dossier: DossierResult | null;
  upcomingDossiers: UpcomingDossier[];
  isLoading: boolean;
  isLoadingUpcoming: boolean;
  error: string | null;
  loadDossier: (meetingId: string, refresh?: boolean) => Promise<void>;
  loadUpcomingDossiers: (hoursAhead?: number) => Promise<void>;
  scheduleDossier: (meetingId: string, minutesBefore?: number) => Promise<boolean>;
  clearDossier: () => void;
}

export function useDossier(): UseDossierReturn {
  const [dossier, setDossier] = useState<DossierResult | null>(null);
  const [upcomingDossiers, setUpcomingDossiers] = useState<UpcomingDossier[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingUpcoming, setIsLoadingUpcoming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDossier = useCallback(async (meetingId: string, refresh = false) => {
    setIsLoading(true);
    setError(null);

    try {
      const url = `/api/intelligence/dossier/${meetingId}${refresh ? '?refresh=true' : ''}`;
      const response = await api.get<{
        success: boolean;
        data: DossierData;
        meeting?: MeetingData;
        cached: boolean;
        generated_at: string;
      }>(url);

      if (response.success) {
        setDossier({
          dossier: response.data,
          meeting: response.meeting,
          cached: response.cached,
          generated_at: response.generated_at,
        });
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load dossier';
      setError(message);
      setDossier(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadUpcomingDossiers = useCallback(async (hoursAhead = 24) => {
    setIsLoadingUpcoming(true);

    try {
      const response = await api.get<{
        success: boolean;
        data: {
          dossiers: UpcomingDossier[];
          count: number;
        };
      }>(`/api/intelligence/upcoming-dossiers?hours_ahead=${hoursAhead}`);

      if (response.success) {
        setUpcomingDossiers(response.data.dossiers || []);
      }
    } catch (err) {
      console.error('Failed to load upcoming dossiers:', err);
      setUpcomingDossiers([]);
    } finally {
      setIsLoadingUpcoming(false);
    }
  }, []);

  const scheduleDossier = useCallback(async (
    meetingId: string,
    minutesBefore = 15,
  ): Promise<boolean> => {
    try {
      const response = await api.post<{
        success: boolean;
        message: string;
      }>(`/api/intelligence/dossier/${meetingId}/schedule?minutes_before=${minutesBefore}`);

      return response.success;
    } catch (err) {
      console.error('Failed to schedule dossier:', err);
      return false;
    }
  }, []);

  const clearDossier = useCallback(() => {
    setDossier(null);
    setError(null);
  }, []);

  return {
    dossier,
    upcomingDossiers,
    isLoading,
    isLoadingUpcoming,
    error,
    loadDossier,
    loadUpcomingDossiers,
    scheduleDossier,
    clearDossier,
  };
}
