'use client';

import { CheckSquare, Archive, Tag, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface Email {
  id: string;
  category: 'FOCUS' | 'REVIEW' | 'JUNK';
}

interface EmailActionsProps {
  email: Email;
  onCategoryChange?: (category: 'FOCUS' | 'REVIEW' | 'JUNK') => void;
  onCreateTask?: () => void;
  onArchive?: () => void;
  showLabels?: boolean;
}

export function EmailActions({
  email,
  onCategoryChange,
  onCreateTask,
  onArchive,
  showLabels = true,
}: EmailActionsProps) {
  const categories: Array<{ value: 'FOCUS' | 'REVIEW' | 'JUNK'; label: string; color: string }> = [
    { value: 'FOCUS', label: 'Focus', color: 'text-accent' },
    { value: 'REVIEW', label: 'Review', color: 'text-primary' },
    { value: 'JUNK', label: 'Junk', color: 'text-muted-foreground' },
  ];

  return (
    <div className="flex items-center gap-1">
      {/* Create Task button */}
      <Button
        variant="outline"
        size="sm"
        onClick={onCreateTask}
        className="text-primary hover:text-primary hover:bg-primary/10"
      >
        <CheckSquare className="h-4 w-4" />
        {showLabels && <span className="ml-2">Create Task</span>}
      </Button>

      {/* Archive button */}
      <Button
        variant="outline"
        size="sm"
        onClick={onArchive}
        className="text-muted-foreground hover:text-foreground"
      >
        <Archive className="h-4 w-4" />
        {showLabels && <span className="ml-2">Archive</span>}
      </Button>

      {/* Category dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="text-muted-foreground">
            <Tag className="h-4 w-4" />
            {showLabels && <span className="ml-2">Category</span>}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Change Category</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {categories.map((cat) => (
            <DropdownMenuItem
              key={cat.value}
              onClick={() => onCategoryChange?.(cat.value)}
              className={`${cat.color} ${email.category === cat.value ? 'bg-muted' : ''}`}
            >
              <span className="flex items-center gap-2">
                {email.category === cat.value && (
                  <span className="h-2 w-2 rounded-full bg-current" />
                )}
                {cat.label}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      {/* More actions dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => window.open(`https://mail.google.com/mail/u/0/#inbox/${email.id}`, '_blank')}>
            Open in Gmail
          </DropdownMenuItem>
          <DropdownMenuItem>Mark as unread</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive">
            Report spam
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
