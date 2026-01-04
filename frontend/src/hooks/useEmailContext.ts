'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface ContactData {
  email: string;
  name?: string | null;
  company?: string | null;
  role?: string | null;
  first_contact?: string | null;
  last_contact?: string | null;
  total_emails_sent: number;
  total_emails_received: number;
  interaction_frequency: string;
  is_vip: boolean;
  common_subjects: string[];
}

interface EmailInteraction {
  id: string;
  subject?: string | null;
  snippet?: string | null;
  direction: 'sent' | 'received';
  timestamp: string;
  is_read: boolean;
}

interface MeetingInteraction {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  location?: string | null;
  is_past: boolean;
}

interface InteractionHistoryData {
  total_emails: number;
  total_meetings: number;
  relationship_score: number;
  recent_emails: EmailInteraction[];
  recent_meetings: MeetingInteraction[];
}

interface UpcomingMeeting {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  location?: string | null;
}

interface RelatedDocument {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string | null;
  matched_keyword?: string | null;
}

interface EmailContextResponse {
  success: boolean;
  data: {
    contact: ContactData | null;
    interaction_history: InteractionHistoryData | null;
    upcoming_meetings: UpcomingMeeting[];
    related_documents: RelatedDocument[];
  };
}

interface UseEmailContextReturn {
  contact: ContactData | null;
  interactionHistory: InteractionHistoryData | null;
  upcomingMeetings: UpcomingMeeting[];
  relatedDocuments: RelatedDocument[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
}

export function useEmailContext(emailId: string | null): UseEmailContextReturn {
  const [contact, setContact] = useState<ContactData | null>(null);
  const [interactionHistory, setInteractionHistory] = useState<InteractionHistoryData | null>(null);
  const [upcomingMeetings, setUpcomingMeetings] = useState<UpcomingMeeting[]>([]);
  const [relatedDocuments, setRelatedDocuments] = useState<RelatedDocument[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchContext = useCallback(async () => {
    if (!emailId) {
      setContact(null);
      setInteractionHistory(null);
      setUpcomingMeetings([]);
      setRelatedDocuments([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get<EmailContextResponse>(
        `/api/emails/${emailId}/context`
      );

      if (response.success) {
        setContact(response.data.contact);
        setInteractionHistory(response.data.interaction_history);
        setUpcomingMeetings(response.data.upcoming_meetings || []);
        setRelatedDocuments(response.data.related_documents || []);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load email context';
      setError(message);
      setContact(null);
      setInteractionHistory(null);
      setUpcomingMeetings([]);
      setRelatedDocuments([]);
    } finally {
      setIsLoading(false);
    }
  }, [emailId]);

  // Fetch context when emailId changes
  useEffect(() => {
    fetchContext();
  }, [fetchContext]);

  const refresh = useCallback(async () => {
    await fetchContext();
  }, [fetchContext]);

  return {
    contact,
    interactionHistory,
    upcomingMeetings,
    relatedDocuments,
    isLoading,
    error,
    refresh,
  };
}
