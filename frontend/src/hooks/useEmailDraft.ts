'use client';

import { useCallback, useState } from 'react';
import { api } from '@/lib/api';

interface Draft {
  id: string;
  subject: string;
  body: string;
  tone?: string;
  suggested_send_time?: string;
  reply_to_email_id?: string;
  status?: string;
  created_at?: string;
}

interface QuickReply {
  label: string;
  preview: string;
  full_body: string;
}

interface UseEmailDraftReturn {
  draft: Draft | null;
  isLoading: boolean;
  isRefining: boolean;
  error: string | null;
  quickReplies: QuickReply[];
  generateDraft: (emailId: string, command: string) => Promise<Draft | null>;
  refineDraft: (feedback: string) => Promise<Draft | null>;
  adjustTone: (tone: 'formal' | 'casual' | 'shorter' | 'longer' | 'urgent') => Promise<Draft | null>;
  saveDraft: (subject: string, body: string) => Promise<Draft | null>;
  discardDraft: () => Promise<boolean>;
  loadQuickReplies: (emailId: string) => Promise<void>;
  clearDraft: () => void;
  setDraft: (draft: Draft | null) => void;
}

export function useEmailDraft(): UseEmailDraftReturn {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefining, setIsRefining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quickReplies, setQuickReplies] = useState<QuickReply[]>([]);

  // Generate a new draft
  const generateDraft = useCallback(async (
    emailId: string,
    command: string
  ): Promise<Draft | null> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.post<{ success: boolean; data: Draft }>(
        `/api/emails/${emailId}/draft`,
        { command }
      );

      if (response.success) {
        setDraft(response.data);
        return response.data;
      }
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to generate draft';
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Refine existing draft
  const refineDraft = useCallback(async (
    feedback: string
  ): Promise<Draft | null> => {
    if (!draft?.id) {
      setError('No draft to refine');
      return null;
    }

    setIsRefining(true);
    setError(null);

    try {
      const response = await api.post<{ success: boolean; data: Draft }>(
        `/api/emails/drafts/${draft.id}/refine`,
        { feedback }
      );

      if (response.success) {
        setDraft({ ...draft, ...response.data });
        return response.data;
      }
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to refine draft';
      setError(message);
      return null;
    } finally {
      setIsRefining(false);
    }
  }, [draft]);

  // Adjust draft tone
  const adjustTone = useCallback(async (
    tone: 'formal' | 'casual' | 'shorter' | 'longer' | 'urgent'
  ): Promise<Draft | null> => {
    if (!draft?.id) {
      setError('No draft to adjust');
      return null;
    }

    setIsRefining(true);
    setError(null);

    try {
      const response = await api.post<{ success: boolean; data: Draft }>(
        `/api/emails/drafts/${draft.id}/tone`,
        { tone }
      );

      if (response.success) {
        setDraft({ ...draft, ...response.data });
        return response.data;
      }
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to adjust tone';
      setError(message);
      return null;
    } finally {
      setIsRefining(false);
    }
  }, [draft]);

  // Save draft manually
  const saveDraft = useCallback(async (
    subject: string,
    body: string
  ): Promise<Draft | null> => {
    if (!draft?.id) {
      setError('No draft to save');
      return null;
    }

    try {
      const response = await api.patch<{ success: boolean; data: Draft }>(
        `/api/emails/drafts/${draft.id}`,
        { subject, body }
      );

      if (response.success) {
        setDraft({ ...draft, subject, body });
        return response.data;
      }
      return null;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save draft';
      setError(message);
      return null;
    }
  }, [draft]);

  // Discard draft
  const discardDraft = useCallback(async (): Promise<boolean> => {
    if (!draft?.id) {
      setDraft(null);
      return true;
    }

    try {
      const response = await api.delete<{ success: boolean }>(
        `/api/emails/drafts/${draft.id}`
      );

      if (response.success) {
        setDraft(null);
        return true;
      }
      return false;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to discard draft';
      setError(message);
      return false;
    }
  }, [draft]);

  // Load quick reply suggestions
  const loadQuickReplies = useCallback(async (emailId: string): Promise<void> => {
    try {
      const response = await api.get<{ success: boolean; data: QuickReply[] }>(
        `/api/emails/${emailId}/quick-replies`
      );

      if (response.success) {
        setQuickReplies(response.data);
      }
    } catch (err) {
      console.error('Failed to load quick replies:', err);
      setQuickReplies([]);
    }
  }, []);

  // Clear draft without API call
  const clearDraft = useCallback(() => {
    setDraft(null);
    setError(null);
    setQuickReplies([]);
  }, []);

  return {
    draft,
    isLoading,
    isRefining,
    error,
    quickReplies,
    generateDraft,
    refineDraft,
    adjustTone,
    saveDraft,
    discardDraft,
    loadQuickReplies,
    clearDraft,
    setDraft,
  };
}
