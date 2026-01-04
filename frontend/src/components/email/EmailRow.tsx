'use client';

import { cn } from '@/lib/utils';
import { Star, Paperclip, AlertCircle, CheckCircle, Trash2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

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

interface EmailRowProps {
  email: Email;
  isSelected?: boolean;
  onSelect?: () => void;
  onStar?: () => void;
  onCategoryChange?: (category: Category) => void;
}

const categoryIcons: Record<Category, React.ElementType> = {
  FOCUS: AlertCircle,
  REVIEW: CheckCircle,
  JUNK: Trash2,
};

const categoryColors: Record<Category, string> = {
  FOCUS: 'text-accent',
  REVIEW: 'text-primary',
  JUNK: 'text-muted-foreground',
};

export function EmailRow({
  email,
  isSelected,
  onSelect,
  onStar,
  onCategoryChange,
}: EmailRowProps) {
  const CategoryIcon = categoryIcons[email.category];
  const displayName = email.from_name || email.from_address;

  const handleCategoryClick = (e: React.MouseEvent, newCategory: Category) => {
    e.stopPropagation();
    if (onCategoryChange && newCategory !== email.category) {
      onCategoryChange(newCategory);
    }
  };

  return (
    <div
      onClick={onSelect}
      className={cn(
        'group flex cursor-pointer items-center gap-3 border-b border-border px-4 py-3 transition-colors hover:bg-muted/50',
        isSelected && 'bg-accent/10',
        !email.is_read && 'bg-card font-medium'
      )}
    >
      {/* Star button */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onStar?.();
        }}
        className="flex-shrink-0"
      >
        <Star
          className={cn(
            'h-5 w-5 transition-colors',
            email.is_starred
              ? 'fill-accent text-accent'
              : 'text-muted-foreground hover:text-accent'
          )}
        />
      </button>

      {/* Category indicator */}
      <div className="flex-shrink-0">
        <CategoryIcon className={cn('h-4 w-4', categoryColors[email.category])} />
      </div>

      {/* Sender */}
      <div className="w-40 flex-shrink-0 truncate">
        <span className={cn(!email.is_read && 'font-semibold text-foreground')}>{displayName}</span>
      </div>

      {/* Subject and snippet */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cn('truncate text-foreground', !email.is_read && 'font-semibold')}>
            {email.subject || '(no subject)'}
          </span>
          {email.has_attachments && (
            <Paperclip className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
          )}
        </div>
        <p className="truncate text-sm text-muted-foreground">{email.snippet}</p>
      </div>

      {/* Category quick actions (visible on hover) */}
      <div className="hidden gap-1 group-hover:flex">
        {(['FOCUS', 'REVIEW', 'JUNK'] as Category[]).map((cat) => {
          const Icon = categoryIcons[cat];
          const isActive = email.category === cat;

          return (
            <button
              key={cat}
              onClick={(e) => handleCategoryClick(e, cat)}
              className={cn(
                'rounded-full p-1 transition-colors',
                isActive
                  ? cn('bg-muted', categoryColors[cat])
                  : 'text-muted-foreground hover:bg-muted hover:text-primary'
              )}
              title={`Mark as ${cat.toLowerCase()}`}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      {/* Time */}
      <div className="w-24 flex-shrink-0 text-right text-sm text-muted-foreground">
        {formatDistanceToNow(new Date(email.received_at), { addSuffix: true })}
      </div>
    </div>
  );
}
