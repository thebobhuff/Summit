'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

interface FeedItem {
  type: 'pattern' | 'alert' | 'opportunity' | 'risk' | 'insight' | 'news';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  action_items?: string[];
  relevance?: string;
  category?: string;
  timestamp?: string;
}

interface QuickBrief {
  headline: string;
  immediate_priorities: string[];
  key_meetings: string[];
  urgent_items: string[];
  suggested_focus: string;
}

interface IntelligenceFeed {
  items: FeedItem[];
  summary: string;
  attention_needed: string[];
  trending_topics: string[];
  generated_at: string;
}

interface UseIntelligenceReturn {
  feed: IntelligenceFeed | null;
  quickBrief: QuickBrief | null;
  isLoading: boolean;
  isBriefLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadQuickBrief: () => Promise<void>;
}

export function useIntelligence(): UseIntelligenceReturn {
  const [feed, setFeed] = useState<IntelligenceFeed | null>(null);
  const [quickBrief, setQuickBrief] = useState<QuickBrief | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isBriefLoading, setIsBriefLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFeed = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await api.get<{
        success: boolean;
        data: IntelligenceFeed;
      }>('/api/intelligence/feed');

      if (response.success) {
        setFeed(response.data);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load intelligence feed';
      setError(message);
      setFeed(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadQuickBrief = useCallback(async () => {
    setIsBriefLoading(true);

    try {
      const response = await api.get<{
        success: boolean;
        data: QuickBrief;
      }>('/api/intelligence/quick-brief');

      if (response.success) {
        setQuickBrief(response.data);
      }
    } catch (err) {
      console.error('Failed to load quick brief:', err);
      setQuickBrief(null);
    } finally {
      setIsBriefLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    await fetchFeed();
  }, [fetchFeed]);

  // Load feed on mount
  useEffect(() => {
    fetchFeed();
  }, [fetchFeed]);

  return {
    feed,
    quickBrief,
    isLoading,
    isBriefLoading,
    error,
    refresh,
    loadQuickBrief,
  };
}
