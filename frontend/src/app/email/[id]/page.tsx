'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { format } from 'date-fns';
import {
  ArrowLeft,
  Star,
  Archive,
  Trash2,
  Reply,
  Forward,
  AlertCircle,
  CheckCircle,
  Paperclip,
  CheckSquare,
  Loader2,
  ListTodo,
  Sparkles,
} from 'lucide-react';
import { CreateTaskDialog } from '@/components/tasks/CreateTaskDialog';
import { useEmailTasks } from '@/hooks/useTasks';
import { useEmailDraft } from '@/hooks/useEmailDraft';
import { AIDraftInput } from '@/components/email/AIDraftInput';
import { DraftComposer } from '@/components/email/DraftComposer';

type Category = 'FOCUS' | 'REVIEW' | 'JUNK';

interface Email {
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
  category_confidence: number | null;
  category_reasoning: string | null;
  has_attachments: boolean;
  labels: string[];
}

const categoryConfig: Record<Category, { icon: React.ElementType; color: string; label: string }> = {
  FOCUS: { icon: AlertCircle, color: 'text-accent bg-accent/10', label: 'Focus' },
  REVIEW: { icon: CheckCircle, color: 'text-primary bg-primary/10', label: 'Review' },
  JUNK: { icon: Trash2, color: 'text-muted-foreground bg-muted', label: 'Junk' },
};

export default function EmailDetailPage() {
  const router = useRouter();
  const params = useParams();
  const emailId = params.id as string;

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [email, setEmail] = useState<Email | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [selectedText, setSelectedText] = useState<string>('');
  const [showDraftInput, setShowDraftInput] = useState(false);

  // Fetch tasks linked to this email
  const { tasks: linkedTasks, refetch: refetchTasks } = useEmailTasks(emailId);

  // Email drafting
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

  useEffect(() => {
    const fetchEmail = async () => {
      try {
        setIsLoading(true);
        const response = await api.get<{ success: boolean; data: Email }>(
          `/api/emails/${emailId}`
        );
        if (response.success) {
          setEmail(response.data);
          // Load quick replies in background
          loadQuickReplies(emailId);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load email');
      } finally {
        setIsLoading(false);
      }
    };

    fetchEmail();
  }, [emailId, loadQuickReplies]);

  const handleStar = async () => {
    if (!email) return;
    try {
      const response = await api.post<{ success: boolean; is_starred: boolean }>(
        `/api/emails/${emailId}/star`
      );
      if (response.success) {
        setEmail({ ...email, is_starred: response.is_starred });
      }
    } catch (err) {
      console.error('Failed to toggle star:', err);
    }
  };

  const handleArchive = async () => {
    try {
      await api.post(`/api/emails/${emailId}/archive`);
      router.push('/email');
    } catch (err) {
      console.error('Failed to archive:', err);
    }
  };

  const handleCategoryChange = async (newCategory: Category) => {
    if (!email || email.category === newCategory) return;
    try {
      await api.patch(`/api/emails/${emailId}`, { category: newCategory });
      setEmail({ ...email, category: newCategory });
    } catch (err) {
      console.error('Failed to update category:', err);
    }
  };

  const handleCreateTask = () => {
    // Get any selected text from the email body
    const selection = window.getSelection();
    const text = selection?.toString() || '';
    setSelectedText(text);
    setTaskDialogOpen(true);
  };

  const handleTaskCreated = () => {
    refetchTasks();
  };

  const handleReply = () => {
    setShowDraftInput(true);
  };

  const handleGenerateDraft = async (command: string) => {
    await generateDraft(emailId, command);
    setShowDraftInput(false);
  };

  const handleQuickReplySelect = (reply: { label: string; preview: string; full_body: string }) => {
    setDraft({
      id: 'quick-reply',
      subject: `Re: ${email?.subject || ''}`,
      body: reply.full_body,
      tone: 'semiformal',
    });
    setShowDraftInput(false);
  };

  const handleSendDraft = async () => {
    // TODO: Implement actual email sending via Gmail API
    alert('Email sending will be implemented with Gmail API integration');
  };

  const handleDiscardDraft = async () => {
    await discardDraft();
  };

  if (isLoading) {
    return (
      <ProtectedRoute>
        <div className="flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-accent" />
        </div>
      </ProtectedRoute>
    );
  }

  if (error || !email) {
    return (
      <ProtectedRoute>
        <div className="flex min-h-screen items-center justify-center">
          <div className="text-center">
            <p className="text-destructive">{error || 'Email not found'}</p>
            <Button variant="outline" onClick={() => router.push('/email')} className="mt-4">
              Back to Inbox
            </Button>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  const CategoryIcon = categoryConfig[email.category].icon;

  return (
    <ProtectedRoute>
      <DashboardLayout>
        {/* Back button and actions */}
        <div className="mb-4 flex items-center justify-between">
          <Button variant="ghost" onClick={() => router.push('/email')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Inbox
          </Button>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={handleStar}
              title={email.is_starred ? 'Unstar' : 'Star'}
            >
              <Star
                className={`h-5 w-5 ${
                  email.is_starred ? 'fill-accent text-accent' : 'text-muted-foreground'
                }`}
              />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleArchive} title="Archive">
              <Archive className="h-5 w-5" />
            </Button>
            <Button
              variant="outline"
              onClick={handleCreateTask}
              title="Create task from email"
            >
              <CheckSquare className="mr-2 h-4 w-4" />
              Create Task
            </Button>
          </div>
        </div>

        {/* Email content */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <CardTitle className="text-xl">{email.subject || '(no subject)'}</CardTitle>
                <div className="mt-2 text-sm text-muted-foreground">
                  <p>
                    <strong>From:</strong> {email.from_name || email.from_address}
                    {email.from_name && ` <${email.from_address}>`}
                  </p>
                  <p>
                    <strong>To:</strong> {email.to_addresses.join(', ')}
                  </p>
                  {email.cc_addresses.length > 0 && (
                    <p>
                      <strong>CC:</strong> {email.cc_addresses.join(', ')}
                    </p>
                  )}
                  <p>
                    <strong>Date:</strong>{' '}
                    {format(new Date(email.received_at), 'PPpp')}
                  </p>
                </div>
              </div>

              {/* Category badge */}
              <div
                className={`flex items-center gap-2 rounded-full px-3 py-1 ${categoryConfig[email.category].color}`}
              >
                <CategoryIcon className="h-4 w-4" />
                <span className="text-sm font-medium">
                  {categoryConfig[email.category].label}
                </span>
              </div>
            </div>

            {/* Category change buttons */}
            <div className="mt-4 flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Move to:</span>
              {(['FOCUS', 'REVIEW', 'JUNK'] as Category[]).map((cat) => {
                const config = categoryConfig[cat];
                const Icon = config.icon;
                const isActive = email.category === cat;

                return (
                  <Button
                    key={cat}
                    variant={isActive ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => handleCategoryChange(cat)}
                    disabled={isActive}
                    className={isActive ? 'bg-primary' : ''}
                  >
                    <Icon className="mr-1 h-4 w-4" />
                    {config.label}
                  </Button>
                );
              })}
            </div>

            {/* AI reasoning */}
            {email.category_reasoning && (
              <div className="mt-3 rounded-lg bg-muted/50 p-3 text-sm">
                <p className="text-muted-foreground">
                  <strong>AI reasoning:</strong> {email.category_reasoning}
                  {email.category_confidence !== null && (
                    <span className="ml-2">
                      ({Math.round(email.category_confidence * 100)}% confidence)
                    </span>
                  )}
                </p>
              </div>
            )}

            {/* Attachments indicator */}
            {email.has_attachments && (
              <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
                <Paperclip className="h-4 w-4" />
                <span>This email has attachments</span>
              </div>
            )}
          </CardHeader>

          <CardContent>
            {/* Email body */}
            <div className="prose prose-sm max-w-none">
              {email.body_html ? (
                <div
                  dangerouslySetInnerHTML={{ __html: email.body_html }}
                  className="email-content"
                />
              ) : (
                <pre className="whitespace-pre-wrap font-sans">{email.body_text}</pre>
              )}
            </div>
          </CardContent>
        </Card>

        {/* AI Draft Section */}
        {draft ? (
          <div className="mt-4">
            <DraftComposer
              draft={draft}
              replyToSubject={email.subject || undefined}
              replyToFrom={email.from_name || email.from_address}
              isRefining={isRefining}
              onSubjectChange={(subject) => setDraft({ ...draft, subject })}
              onBodyChange={(body) => setDraft({ ...draft, body })}
              onAdjustTone={adjustTone}
              onRefine={refineDraft}
              onSend={handleSendDraft}
              onDiscard={handleDiscardDraft}
              onSave={() => saveDraft(draft.subject, draft.body)}
            />
          </div>
        ) : showDraftInput ? (
          <Card className="mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="h-4 w-4 text-accent" />
                AI Reply
              </CardTitle>
            </CardHeader>
            <CardContent>
              <AIDraftInput
                onGenerateDraft={handleGenerateDraft}
                quickReplies={quickReplies}
                onQuickReplySelect={handleQuickReplySelect}
                isLoading={isDraftLoading}
              />
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                onClick={() => setShowDraftInput(false)}
              >
                Cancel
              </Button>
            </CardContent>
          </Card>
        ) : (
          /* Quick actions */
          <div className="mt-4 flex gap-2">
            <Button
              className="bg-primary hover:bg-primary/90"
              onClick={handleReply}
            >
              <Reply className="mr-2 h-4 w-4" />
              Reply
            </Button>
            <Button
              variant="outline"
              onClick={handleReply}
            >
              <Sparkles className="mr-2 h-4 w-4 text-accent" />
              AI Reply
            </Button>
            <Button variant="outline">
              <Forward className="mr-2 h-4 w-4" />
              Forward
            </Button>
          </div>
        )}

        {/* Linked Tasks */}
        {linkedTasks.length > 0 && (
          <Card className="mt-4">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ListTodo className="h-4 w-4" />
                Linked Tasks ({linkedTasks.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {linkedTasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-2 w-2 rounded-full ${
                          task.status === 'done'
                            ? 'bg-green-500'
                            : task.status === 'in_progress'
                            ? 'bg-accent'
                            : 'bg-muted-foreground/30'
                        }`}
                      />
                      <span
                        className={
                          task.status === 'done'
                            ? 'text-muted-foreground line-through'
                            : ''
                        }
                      >
                        {task.title}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground capitalize">
                      {task.status.replace('_', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Create Task Dialog */}
        <CreateTaskDialog
          open={taskDialogOpen}
          onOpenChange={setTaskDialogOpen}
          emailId={emailId}
          emailSubject={email.subject || undefined}
          selectedText={selectedText}
          onSuccess={handleTaskCreated}
        />
      </DashboardLayout>
    </ProtectedRoute>
  );
}
