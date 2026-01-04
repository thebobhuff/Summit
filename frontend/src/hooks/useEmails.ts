'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';

type Category = 'FOCUS' | 'REVIEW' | 'JUNK';
type FilterCategory = 'ALL' | Category;

interface Email {
  id: string;
  gmail_id: string;
  from_address: string;
  from_name: string | null;
  subject: string | null;
  snippet: string | null;
  received_at: string;
  is_read: boolean;
  is_starred: boolean;
  category: Category;
  category_confidence: number | null;
  has_attachments: boolean;
  labels: string[];
}

interface EmailStats {
  focus_unread: number;
  review_unread: number;
  junk_unread: number;
  total_unread: number;
}

interface Pagination {
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

interface UseEmailsOptions {
  category?: FilterCategory;
  isRead?: boolean;
  isStarred?: boolean;
  search?: string;
  pageSize?: number;
}

interface UseEmailsReturn {
  emails: Email[];
  stats: EmailStats | null;
  pagination: Pagination | null;
  isLoading: boolean;
  error: string | null;
  category: FilterCategory;
  setCategory: (category: FilterCategory) => void;
  page: number;
  setPage: (page: number) => void;
  refetch: () => Promise<void>;
  updateCategory: (emailId: string, category: Category) => Promise<void>;
  toggleStar: (emailId: string) => Promise<void>;
  markAsRead: (emailId: string, isRead?: boolean) => Promise<void>;
}

export function useEmails(options: UseEmailsOptions = {}): UseEmailsReturn {
  const { pageSize = 20, isRead, isStarred, search } = options;

  const [emails, setEmails] = useState<Email[]>([]);
  const [stats, setStats] = useState<EmailStats | null>(null);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<FilterCategory>(options.category || 'ALL');
  const [page, setPage] = useState(1);

  // Fetch emails
  const fetchEmails = useCallback(async () => {
    try {
      setError(null);
      const params = new URLSearchParams();

      if (category !== 'ALL') {
        params.append('category', category);
      }
      if (isRead !== undefined) {
        params.append('is_read', String(isRead));
      }
      if (isStarred !== undefined) {
        params.append('is_starred', String(isStarred));
      }
      if (search) {
        params.append('search', search);
      }
      params.append('page', String(page));
      params.append('page_size', String(pageSize));

      const queryString = params.toString();
      const response = await api.get<{
        success: boolean;
        data: Email[];
        pagination: Pagination;
      }>(`/api/emails${queryString ? `?${queryString}` : ''}`);

      if (response.success) {
        setEmails(response.data);
        setPagination(response.pagination);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch emails');
    }
  }, [category, isRead, isStarred, search, page, pageSize]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get<{ success: boolean; data: EmailStats }>(
        '/api/emails/stats'
      );
      if (response.success) {
        setStats(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch email stats:', err);
    }
  }, []);

  // Initial fetch
  useEffect(() => {
    setIsLoading(true);
    Promise.all([fetchEmails(), fetchStats()]).finally(() => setIsLoading(false));
  }, [fetchEmails, fetchStats]);

  // Reset page when category changes
  useEffect(() => {
    setPage(1);
  }, [category]);

  // Real-time updates via Supabase
  useEffect(() => {
    const supabase = getSupabaseClient();

    const channel = supabase
      .channel('email-updates')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'emails' },
        () => {
          fetchEmails();
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchEmails, fetchStats]);

  // Update category (with feedback recording)
  const updateCategory = useCallback(async (emailId: string, newCategory: Category) => {
    try {
      await api.patch(`/api/emails/${emailId}`, { category: newCategory });

      // Optimistic update
      setEmails((prev) =>
        prev.map((email) =>
          email.id === emailId
            ? { ...email, category: newCategory, category_confidence: 1.0 }
            : email
        )
      );

      // Refetch stats
      fetchStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category');
      // Revert on error
      fetchEmails();
    }
  }, [fetchEmails, fetchStats]);

  // Toggle star
  const toggleStar = useCallback(async (emailId: string) => {
    try {
      const response = await api.post<{ success: boolean; is_starred: boolean }>(
        `/api/emails/${emailId}/star`
      );

      if (response.success) {
        // Optimistic update
        setEmails((prev) =>
          prev.map((email) =>
            email.id === emailId ? { ...email, is_starred: response.is_starred } : email
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle star');
    }
  }, []);

  // Mark as read/unread
  const markAsRead = useCallback(async (emailId: string, isRead = true) => {
    try {
      await api.post(`/api/emails/${emailId}/read?is_read=${isRead}`);

      // Optimistic update
      setEmails((prev) =>
        prev.map((email) =>
          email.id === emailId ? { ...email, is_read: isRead } : email
        )
      );

      // Refetch stats
      fetchStats();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update read status');
    }
  }, [fetchStats]);

  return {
    emails,
    stats,
    pagination,
    isLoading,
    error,
    category,
    setCategory,
    page,
    setPage,
    refetch: fetchEmails,
    updateCategory,
    toggleStar,
    markAsRead,
  };
}
