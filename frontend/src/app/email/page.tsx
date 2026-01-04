'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { CategoryTabs } from '@/components/email/CategoryTabs';
import { EmailList } from '@/components/email/EmailList';
import { EmailPreviewPane } from '@/components/email/EmailPreviewPane';
import { useEmails } from '@/hooks/useEmails';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RefreshCw, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { api, endpoints } from '@/lib/api';

export const dynamic = 'force-dynamic';

type Category = 'FOCUS' | 'REVIEW' | 'JUNK';
type FilterCategory = 'ALL' | Category;

interface EmailDetail {
  id: string;
  gmail_id: string;
  from_address: string;
  from_name: string | null;
  to_addresses: string[];
  cc_addresses: string[];
  subject: string | null;
  snippet: string | null;
  body_text: string | null;
  body_html: string | null;
  received_at: string;
  is_read: boolean;
  is_starred: boolean;
  category: Category;
  has_attachments: boolean;
}

function EmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCategory = (searchParams.get('category')?.toUpperCase() as FilterCategory) || 'ALL';

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<EmailDetail | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const {
    emails,
    stats,
    pagination,
    isLoading,
    error,
    category,
    setCategory,
    page,
    setPage,
    refetch,
    updateCategory,
    toggleStar,
    markAsRead,
  } = useEmails({ category: initialCategory, search: searchQuery || undefined });

  const handleCategoryChange = (newCategory: FilterCategory) => {
    setCategory(newCategory);
    // Update URL
    const params = new URLSearchParams(searchParams.toString());
    if (newCategory === 'ALL') {
      params.delete('category');
    } else {
      params.set('category', newCategory.toLowerCase());
    }
    router.push(`/email?${params.toString()}`);
  };

  const handleEmailSelect = async (email: { id: string }) => {
    console.log('=== EMAIL CLICKED ===', email.id);
    markAsRead(email.id);
    setIsLoadingDetail(true);
    setSelectedEmail(null); // Clear previous email first

    try {
      console.log('Fetching email detail for:', email.id);
      console.log('Endpoint:', endpoints.emails.detail(email.id));
      const response = await api.get<{ success: boolean; data: EmailDetail }>(
        endpoints.emails.detail(email.id)
      );
      console.log('Email detail response:', response);
      if (response.success) {
        console.log('Setting selected email:', response.data.subject);
        setSelectedEmail(response.data);
      } else {
        console.error('Response not successful:', response);
        alert('Failed to load email: Response not successful');
      }
    } catch (error) {
      console.error('Failed to load email details:', error);
      alert(`Failed to load email: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setIsLoadingDetail(false);
      console.log('=== LOADING COMPLETE ===');
    }
  };

  const handleReply = (email: EmailDetail) => {
    router.push(`/email/${email.id}?action=reply`);
  };

  const handleReplyAll = (email: EmailDetail) => {
    router.push(`/email/${email.id}?action=replyall`);
  };

  const handleForward = (email: EmailDetail) => {
    router.push(`/email/${email.id}?action=forward`);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    refetch();
  };

  return (
    <ProtectedRoute>
      <DashboardLayout>
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold text-foreground">Inbox</h1>

          <div className="flex items-center gap-2">
            {/* Search */}
            <form onSubmit={handleSearch} className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search emails..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 pl-9 bg-card border-border"
              />
            </form>

            {/* Refresh */}
            <Button variant="outline" size="icon" onClick={refetch} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Category tabs */}
        <div className="mb-4">
          <CategoryTabs
            activeCategory={category}
            onCategoryChange={handleCategoryChange}
            counts={
              stats
                ? {
                    focus: stats.focus_unread,
                    review: stats.review_unread,
                    junk: stats.junk_unread,
                    total: stats.total_unread,
                  }
                : undefined
            }
          />
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 p-4 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
            <p>{error}</p>
          </div>
        )}

        {/* Split view: Email list + Preview pane */}
        <div className="flex flex-col lg:flex-row gap-4" style={{ height: 'calc(100vh - 320px)' }}>
          {/* Email list */}
          <div className="flex-1 rounded-lg bg-card shadow border border-border flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-hidden">
              <EmailList
                emails={emails}
                isLoading={isLoading}
                selectedId={selectedEmail?.id}
                onSelect={handleEmailSelect}
                onStar={toggleStar}
                onCategoryChange={updateCategory}
                emptyMessage={
                  category === 'ALL'
                    ? 'Your inbox is empty'
                    : `No ${category.toLowerCase()} emails`
                }
              />
            </div>

            {/* Pagination */}
            {pagination && pagination.total_pages > 1 && (
              <div className="flex-shrink-0 flex items-center justify-between border-t border-border px-4 py-3">
                <p className="text-sm text-muted-foreground">
                  Showing {(page - 1) * pagination.page_size + 1} to{' '}
                  {Math.min(page * pagination.page_size, pagination.total)} of{' '}
                  {pagination.total} emails
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page - 1)}
                    disabled={page <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    Page {page} of {pagination.total_pages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(page + 1)}
                    disabled={page >= pagination.total_pages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>

          {/* Preview pane - hidden on mobile, 50% width on desktop */}
          <div className="hidden lg:flex lg:w-1/2 rounded-lg shadow overflow-hidden min-h-0">
            <EmailPreviewPane
              email={selectedEmail}
              isLoading={isLoadingDetail}
              onReply={handleReply}
              onReplyAll={handleReplyAll}
              onForward={handleForward}
              onStar={toggleStar}
            />
          </div>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}

export default function EmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-accent border-t-transparent" />
        </div>
      }
    >
      <EmailContent />
    </Suspense>
  );
}
