'use client';

import { BentoCard } from './BentoCard';
import { Mail, AlertCircle, CheckCircle, Archive } from 'lucide-react';
import Link from 'next/link';

interface EmailStats {
  total_unread: number;
  focus_count: number;
  review_count: number;
  today_received: number;
}

interface InboxPulseTileProps {
  stats: EmailStats | null;
  isLoading?: boolean;
}

export function InboxPulseTile({ stats, isLoading }: InboxPulseTileProps) {
  if (isLoading) {
    return (
      <BentoCard title="Inbox Pulse" icon={<Mail className="h-5 w-5" />}>
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </BentoCard>
    );
  }

  if (!stats) {
    return (
      <BentoCard title="Inbox Pulse" icon={<Mail className="h-5 w-5" />}>
        <div className="flex flex-col items-center justify-center gap-2 py-4 text-muted-foreground">
          <Mail className="h-8 w-8 opacity-50" />
          <p>Connect your email to see stats</p>
        </div>
      </BentoCard>
    );
  }

  const statItems = [
    {
      label: 'Focus',
      value: stats.focus_count,
      icon: AlertCircle,
      color: 'text-accent',
      bgColor: 'bg-accent/10',
      href: '/email?category=focus',
    },
    {
      label: 'Review',
      value: stats.review_count,
      icon: CheckCircle,
      color: 'text-primary',
      bgColor: 'bg-primary/10',
      href: '/email?category=review',
    },
    {
      label: 'Unread',
      value: stats.total_unread,
      icon: Mail,
      color: 'text-foreground',
      bgColor: 'bg-muted',
      href: '/email?filter=unread',
    },
    {
      label: 'Today',
      value: stats.today_received,
      icon: Archive,
      color: 'text-green-600 dark:text-green-400',
      bgColor: 'bg-green-500/10',
      href: '/email?filter=today',
    },
  ];

  return (
    <BentoCard title="Inbox Pulse" icon={<Mail className="h-5 w-5" />}>
      <div className="grid grid-cols-2 gap-3">
        {statItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className={`flex flex-col items-center justify-center rounded-lg p-3 transition-colors hover:opacity-80 ${item.bgColor}`}
          >
            <item.icon className={`h-5 w-5 ${item.color}`} />
            <span className={`text-2xl font-bold ${item.color}`}>{item.value}</span>
            <span className="text-xs text-muted-foreground">{item.label}</span>
          </Link>
        ))}
      </div>
    </BentoCard>
  );
}
