'use client';

import { useState, useCallback } from 'react';
import { format } from 'date-fns';
import { Mail, Calendar, User, Paperclip, Star, Archive, Reply } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { EmailActions } from './EmailActions';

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

interface EmailDetailProps {
  email: Email;
  onCategoryChange?: (category: 'FOCUS' | 'REVIEW' | 'JUNK') => void;
  onStarToggle?: () => void;
  onArchive?: () => void;
  onCreateTask?: (selectedText?: string) => void;
  onReply?: () => void;
}

export function EmailDetail({
  email,
  onCategoryChange,
  onStarToggle,
  onArchive,
  onCreateTask,
  onReply,
}: EmailDetailProps) {
  const [selectedText, setSelectedText] = useState<string>('');

  const handleTextSelection = useCallback(() => {
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) {
      setSelectedText(selection.toString().trim());
    } else {
      setSelectedText('');
    }
  }, []);

  const handleCreateTaskFromSelection = useCallback(() => {
    onCreateTask?.(selectedText);
    setSelectedText('');
    window.getSelection()?.removeAllRanges();
  }, [selectedText, onCreateTask]);

  const categoryColors = {
    FOCUS: 'bg-accent/10 text-accent border-accent/20',
    REVIEW: 'bg-primary/10 text-primary border-primary/20',
    JUNK: 'bg-muted text-muted-foreground border-border',
  };

  const getInitials = (name: string | null, email: string) => {
    if (name) {
      return name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    return email.charAt(0).toUpperCase();
  };

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="bg-primary/10 text-primary">
                {getInitials(email.from_name, email.from_address)}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <h2 className="text-xl font-semibold text-foreground">
                {email.subject || '(no subject)'}
              </h2>
              <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <User className="h-4 w-4" />
                <span className="font-medium">
                  {email.from_name || email.from_address}
                </span>
                {email.from_name && (
                  <span className="text-muted-foreground">&lt;{email.from_address}&gt;</span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>
                  {format(new Date(email.received_at), 'EEEE, MMMM d, yyyy \'at\' h:mm a')}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={categoryColors[email.category]}>
              {email.category}
            </Badge>
            <Button
              variant="ghost"
              size="icon"
              onClick={onStarToggle}
              className={email.is_starred ? 'text-accent' : 'text-muted-foreground'}
            >
              <Star className="h-5 w-5" fill={email.is_starred ? 'currentColor' : 'none'} />
            </Button>
          </div>
        </div>

        {/* To/Cc */}
        <div className="mt-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="font-medium">To:</span>
            <span>{email.to_addresses.join(', ')}</span>
          </div>
          {email.cc_addresses && email.cc_addresses.length > 0 && (
            <div className="mt-1 flex items-center gap-2">
              <span className="font-medium">Cc:</span>
              <span>{email.cc_addresses.join(', ')}</span>
            </div>
          )}
        </div>

        {/* Attachments indicator */}
        {email.has_attachments && (
          <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
            <Paperclip className="h-4 w-4" />
            <span>{email.attachment_count} attachment{email.attachment_count > 1 ? 's' : ''}</span>
          </div>
        )}

        {/* Action bar */}
        <div className="mt-4 flex items-center gap-2">
          <EmailActions
            email={email}
            onCategoryChange={onCategoryChange}
            onCreateTask={() => onCreateTask?.()}
            onArchive={onArchive}
          />
          <Button
            variant="outline"
            size="sm"
            onClick={onReply}
            className="ml-auto"
          >
            <Reply className="mr-2 h-4 w-4" />
            Reply
          </Button>
        </div>
      </div>

      {/* Selection action bar */}
      {selectedText && (
        <div className="sticky top-0 z-10 flex items-center justify-between bg-accent/10 border-b border-accent/20 px-4 py-2">
          <span className="text-sm text-accent">
            Text selected: &quot;{selectedText.slice(0, 50)}{selectedText.length > 50 ? '...' : ''}&quot;
          </span>
          <Button
            size="sm"
            onClick={handleCreateTaskFromSelection}
            className="bg-accent hover:bg-accent/90 text-accent-foreground"
          >
            Create Task from Selection
          </Button>
        </div>
      )}

      <Separator />

      {/* Email body */}
      <div
        className="flex-1 overflow-auto p-6"
        onMouseUp={handleTextSelection}
        onKeyUp={handleTextSelection}
      >
        {email.body_html ? (
          <div
            className="prose prose-sm max-w-none dark:prose-invert"
            dangerouslySetInnerHTML={{ __html: email.body_html }}
          />
        ) : (
          <pre className="whitespace-pre-wrap font-sans text-sm text-foreground">
            {email.body_text || email.snippet || 'No content'}
          </pre>
        )}
      </div>
    </div>
  );
}
