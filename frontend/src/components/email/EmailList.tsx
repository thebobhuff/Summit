'use client';

import { EmailRow } from './EmailRow';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Mail, Loader2 } from 'lucide-react';

type Category = 'FOCUS' | 'REVIEW' | 'JUNK';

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
  has_attachments: boolean;
}

interface EmailListProps {
  emails: Email[];
  isLoading?: boolean;
  selectedId?: string;
  onSelect?: (email: Email) => void;
  onStar?: (emailId: string) => void;
  onCategoryChange?: (emailId: string, category: Category) => void;
  emptyMessage?: string;
}

export function EmailList({
  emails,
  isLoading,
  selectedId,
  onSelect,
  onStar,
  onCategoryChange,
  emptyMessage = 'No emails in this category',
}: EmailListProps) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-accent" />
        <p className="mt-4 text-muted-foreground">Loading emails...</p>
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Mail className="h-12 w-12 text-muted-foreground/50" />
        <p className="mt-4 text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="divide-y divide-border">
        {emails.map((email) => (
          <EmailRow
            key={email.id}
            email={email}
            isSelected={email.id === selectedId}
            onSelect={() => onSelect?.(email)}
            onStar={() => onStar?.(email.id)}
            onCategoryChange={(category) => onCategoryChange?.(email.id, category)}
          />
        ))}
      </div>
    </ScrollArea>
  );
}
