'use client';

import { cn } from '@/lib/utils';
import { AlertCircle, CheckCircle, Trash2, Inbox } from 'lucide-react';

type Category = 'ALL' | 'FOCUS' | 'REVIEW' | 'JUNK';

interface CategoryTabsProps {
  activeCategory: Category;
  onCategoryChange: (category: Category) => void;
  counts?: {
    focus: number;
    review: number;
    junk: number;
    total: number;
  };
}

const categories: { id: Category; label: string; icon: React.ElementType; color: string }[] = [
  { id: 'ALL', label: 'All', icon: Inbox, color: 'text-primary' },
  { id: 'FOCUS', label: 'Focus', icon: AlertCircle, color: 'text-accent' },
  { id: 'REVIEW', label: 'Review', icon: CheckCircle, color: 'text-primary' },
  { id: 'JUNK', label: 'Junk', icon: Trash2, color: 'text-muted-foreground' },
];

export function CategoryTabs({ activeCategory, onCategoryChange, counts }: CategoryTabsProps) {
  const getCount = (category: Category): number => {
    if (!counts) return 0;
    switch (category) {
      case 'ALL':
        return counts.total;
      case 'FOCUS':
        return counts.focus;
      case 'REVIEW':
        return counts.review;
      case 'JUNK':
        return counts.junk;
      default:
        return 0;
    }
  };

  return (
    <div className="flex gap-1 rounded-lg bg-muted p-1">
      {categories.map((cat) => {
        const isActive = activeCategory === cat.id;
        const count = getCount(cat.id);

        return (
          <button
            key={cat.id}
            onClick={() => onCategoryChange(cat.id)}
            className={cn(
              'flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors',
              isActive
                ? 'bg-card shadow-sm text-card-foreground'
                : 'hover:bg-background/50 text-muted-foreground'
            )}
          >
            <cat.icon className={cn('h-4 w-4', isActive ? cat.color : 'text-muted-foreground')} />
            <span className={isActive ? 'text-foreground' : 'text-muted-foreground'}>
              {cat.label}
            </span>
            {count > 0 && (
              <span
                className={cn(
                  'ml-1 rounded-full px-2 py-0.5 text-xs',
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'bg-background/50 text-muted-foreground'
                )}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
