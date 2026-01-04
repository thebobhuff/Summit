'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmailDetail } from '@/components/email/EmailDetail';
import { AIDraftInput } from '@/components/email/AIDraftInput';
import { DraftComposer } from '@/components/email/DraftComposer';
import { AttachmentSuggestions } from '@/components/email/AttachmentSuggestions';
import { EmailContextSidebar } from '@/components/email/EmailContextSidebar';
import { CreateTaskDialog } from '@/components/tasks/CreateTaskDialog';
import { useEmailDraft } from '@/hooks/useEmailDraft';
import { useEmailContext } from '@/hooks/useEmailContext';
import { api } from '@/lib/api';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

interface Email {
  id: string;
  gmail_id: string;
  thread_id: string;
  from_address: string;
  from_name: string | null;
  to_addresses: string[];
  cc_addresses?: string[];
  subject: string | null;
  snippet: string | null;
  body_text: string | null;
  body_html: string | null;
  received_at: string;
  is_read: boolean;
  is_starred: boolean;
  is_archived: boolean;
  category: 'FOCUS' | 'REVIEW' | 'JUNK';
  category_confidence: number | null;
  has_attachments: boolean;
  attachment_count: number;
}

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  iconLink?: string;
  modifiedTime?: string;
  matched_keyword?: string;
}

export default function EmailDetailPage() {
  const params = useParams();
  const router = useRouter();
  const emailId = params.emailId as string;

  const [email, setEmail] = useState<Email | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Task creation dialog state
  const [isCreateTaskOpen, setIsCreateTaskOpen] = useState(false);
  const [selectedText, setSelectedText] = useState<string>('');

  // AI Draft state
  const [isSending, setIsSending] = useState(false);
  const [showDraftPanel, setShowDraftPanel] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<DriveFile[]>([]);

  // Context sidebar state
  const [isContextSidebarOpen, setIsContextSidebarOpen] = useState(true);

  // Email context hook
  const {
    contact,
    interactionHistory,
    upcomingMeetings,
    relatedDocuments,
    isLoading: isContextLoading,
  } = useEmailContext(emailId);

  // Email draft hook
  const {
    draft,
    isLoading: isDraftLoading,
    isRefining,
    quickReplies,
    generateDraft,
    refineDraft,
    adjustTone,
    saveDraft,
    discardDraft,
    loadQuickReplies,
    setDraft,
  } = useEmailDraft();

  // Fetch email details
  useEffect(() => {
    async function fetchEmail() {
      if (!emailId) return;

      try {
        setIsLoading(true);
        setError(null);
        const response = await api.get<{ success: boolean; data: Email }>(
          `/api/emails/${emailId}`
        );

        if (response.success) {
          setEmail(response.data);

          // Mark as read if not already
          if (!response.data.is_read) {
            await api.patch(`/api/emails/${emailId}`, { is_read: true });
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load email');
      } finally {
        setIsLoading(false);
      }
    }

    fetchEmail();
  }, [emailId]);

  // Load quick replies when email loads
  useEffect(() => {
    if (email?.id) {
      loadQuickReplies(email.id);
    }
  }, [email?.id, loadQuickReplies]);

  // Handle category change
  const handleCategoryChange = useCallback(async (category: 'FOCUS' | 'REVIEW' | 'JUNK') => {
    if (!email) return;

    try {
      const response = await api.patch<{ success: boolean; data: Email }>(
        `/api/emails/${emailId}`,
        { category }
      );

      if (response.success) {
        setEmail(response.data);
      }
    } catch (err) {
      console.error('Failed to update category:', err);
    }
  }, [email, emailId]);

  // Handle star toggle
  const handleStarToggle = useCallback(async () => {
    if (!email) return;

    try {
      const response = await api.patch<{ success: boolean; data: Email }>(
        `/api/emails/${emailId}`,
        { is_starred: !email.is_starred }
      );

      if (response.success) {
        setEmail(response.data);
      }
    } catch (err) {
      console.error('Failed to toggle star:', err);
    }
  }, [email, emailId]);

  // Handle archive
  const handleArchive = useCallback(async () => {
    if (!email) return;

    try {
      await api.post(`/api/emails/${emailId}/archive`);
      router.push('/inbox');
    } catch (err) {
      console.error('Failed to archive:', err);
    }
  }, [email, emailId, router]);

  // Handle create task
  const handleCreateTask = useCallback((text?: string) => {
    setSelectedText(text || '');
    setIsCreateTaskOpen(true);
  }, []);

  // Handle reply - show the draft panel
  const handleReply = useCallback(() => {
    setShowDraftPanel(true);
  }, []);

  // Handle context sidebar toggle
  const handleContextSidebarToggle = useCallback(() => {
    setIsContextSidebarOpen(prev => !prev);
  }, []);

  // Handle clicking on an email in the interaction history
  const handleHistoryEmailClick = useCallback((historyEmailId: string) => {
    router.push(`/inbox/${historyEmailId}`);
  }, [router]);

  // Handle generate draft from AI command
  const handleGenerateDraft = useCallback(async (command: string) => {
    if (!emailId) return;
    await generateDraft(emailId, command);
  }, [emailId, generateDraft]);

  // Handle quick reply selection
  const handleQuickReplySelect = useCallback((reply: { label: string; preview: string; full_body: string }) => {
    // Create a draft from the quick reply
    const newDraft = {
      id: `quick-${Date.now()}`,
      subject: email?.subject ? `Re: ${email.subject.replace(/^Re:\s*/i, '')}` : '',
      body: reply.full_body,
      reply_to_email_id: emailId,
    };
    setDraft(newDraft);
  }, [email?.subject, emailId, setDraft]);

  // Handle subject change
  const handleSubjectChange = useCallback((subject: string) => {
    if (draft) {
      setDraft({ ...draft, subject });
    }
  }, [draft, setDraft]);

  // Handle body change
  const handleBodyChange = useCallback((body: string) => {
    if (draft) {
      setDraft({ ...draft, body });
    }
  }, [draft, setDraft]);

  // Handle tone adjustment
  const handleAdjustTone = useCallback(async (tone: 'formal' | 'casual' | 'shorter' | 'longer' | 'urgent') => {
    await adjustTone(tone);
  }, [adjustTone]);

  // Handle refine draft
  const handleRefine = useCallback(async (feedback: string) => {
    await refineDraft(feedback);
  }, [refineDraft]);

  // Handle save draft
  const handleSaveDraft = useCallback(async () => {
    if (draft) {
      await saveDraft(draft.subject, draft.body);
    }
  }, [draft, saveDraft]);

  // Handle discard draft
  const handleDiscardDraft = useCallback(async () => {
    await discardDraft();
    setAttachedFiles([]);
    setShowDraftPanel(false);
  }, [discardDraft]);

  // Handle attach file
  const handleAttach = useCallback((file: DriveFile) => {
    setAttachedFiles(prev => [...prev, file]);
  }, []);

  // Handle remove attachment
  const handleRemoveAttachment = useCallback((fileId: string) => {
    setAttachedFiles(prev => prev.filter(f => f.id !== fileId));
  }, []);

  // Handle send email
  const handleSend = useCallback(async () => {
    if (!draft || !email) return;

    setIsSending(true);
    try {
      await api.post(`/api/emails/${emailId}/send`, {
        draft_id: draft.id,
        subject: draft.subject,
        body: draft.body,
        attachments: attachedFiles.map(f => f.id),
      });

      // Clear draft state and close panel
      await discardDraft();
      setAttachedFiles([]);
      setShowDraftPanel(false);

      // Optionally navigate back to inbox or show success message
      router.push('/inbox');
    } catch (err) {
      console.error('Failed to send email:', err);
    } finally {
      setIsSending(false);
    }
  }, [draft, email, emailId, attachedFiles, discardDraft, router]);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !email) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-destructive">{error || 'Email not found'}</p>
        <Button variant="outline" onClick={() => router.push('/inbox')}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Inbox
        </Button>
      </div>
    );
  }

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="flex h-full bg-background">
          {/* Main content area */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Back button */}
            <div className="border-b px-4 py-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => router.push('/inbox')}
                className="text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to Inbox
              </Button>
            </div>

            {/* Email content */}
            <div className="flex-1 overflow-hidden">
              <EmailDetail
                email={email}
                onCategoryChange={handleCategoryChange}
                onStarToggle={handleStarToggle}
                onArchive={handleArchive}
                onCreateTask={handleCreateTask}
                onReply={handleReply}
              />
            </div>

            {/* AI Draft Panel */}
            {showDraftPanel && (
              <div className="border-t bg-muted/30 p-4 space-y-4">
                {!draft ? (
                  <AIDraftInput
                    onGenerateDraft={handleGenerateDraft}
                    quickReplies={quickReplies}
                    onQuickReplySelect={handleQuickReplySelect}
                    isLoading={isDraftLoading}
                    placeholder="Type a command like 'reply yes' or 'decline politely'..."
                  />
                ) : (
                  <>
                    <DraftComposer
                      draft={draft}
                      replyToSubject={email.subject || undefined}
                      replyToFrom={email.from_name || email.from_address}
                      isRefining={isRefining || isSending}
                      onSubjectChange={handleSubjectChange}
                      onBodyChange={handleBodyChange}
                      onAdjustTone={handleAdjustTone}
                      onRefine={handleRefine}
                      onSend={handleSend}
                      onDiscard={handleDiscardDraft}
                      onSave={handleSaveDraft}
                    />
                    <AttachmentSuggestions
                      emailSubject={draft.subject}
                      emailBody={draft.body}
                      onAttach={handleAttach}
                      attachedFiles={attachedFiles}
                      onRemove={handleRemoveAttachment}
                    />
                  </>
                )}
              </div>
            )}
          </div>

          {/* Context Sidebar */}
          <EmailContextSidebar
            isOpen={isContextSidebarOpen}
            isLoading={isContextLoading}
            contact={contact}
            interactionHistory={interactionHistory}
            upcomingMeetings={upcomingMeetings}
            relatedDocuments={relatedDocuments}
            onToggle={handleContextSidebarToggle}
            onEmailClick={handleHistoryEmailClick}
          />

          {/* Create Task Dialog */}
          <CreateTaskDialog
            open={isCreateTaskOpen}
            onOpenChange={setIsCreateTaskOpen}
            emailId={email.id}
            emailSubject={email.subject || undefined}
            selectedText={selectedText || undefined}
            onSuccess={() => {
              setSelectedText('');
            }}
          />
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
