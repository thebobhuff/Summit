'use client';

import { BentoCard } from './BentoCard';
import { Button } from '@/components/ui/button';
import { Plus, Mail, Calendar, CheckSquare, RefreshCw } from 'lucide-react';
import Link from 'next/link';

interface QuickActionsTileProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function QuickActionsTile({ onRefresh, isRefreshing }: QuickActionsTileProps) {
  const actions = [
    {
      label: 'New Task',
      icon: Plus,
      href: '/tasks/new',
      color: 'bg-accent hover:bg-accent/90 text-accent-foreground font-semibold',
    },
    {
      label: 'Compose',
      icon: Mail,
      href: '/email/compose',
      color: 'bg-primary hover:bg-primary/90 text-primary-foreground',
    },
    {
      label: 'Schedule',
      icon: Calendar,
      href: '/calendar/new',
      color: 'bg-secondary hover:bg-secondary/80 text-secondary-foreground',
    },
    {
      label: 'Tasks',
      icon: CheckSquare,
      href: '/tasks',
      color: 'bg-muted hover:bg-muted/80 text-foreground border border-border',
    },
  ];

  return (
    <BentoCard title="Quick Actions" icon={<Plus className="h-5 w-5" />}>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          {actions.map((action) => (
            <Button key={action.label} className={action.color} size="sm" asChild>
              <Link href={action.href}>
                <action.icon className="mr-1 h-4 w-4" />
                {action.label}
              </Link>
            </Button>
          ))}
        </div>

        {onRefresh && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="w-full"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            {isRefreshing ? 'Syncing...' : 'Sync Now'}
          </Button>
        )}
      </div>
    </BentoCard>
  );
}
