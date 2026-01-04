'use client';

import { useEffect, useState } from 'react';
import { BentoCard } from './BentoCard';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, Users, ExternalLink } from 'lucide-react';

interface NextMeeting {
  id: string;
  title: string;
  start_time: string;
  minutes_until: number;
  attendee_count: number;
  meeting_link: string | null;
}

interface NextMeetingTileProps {
  meeting: NextMeeting | null;
  isLoading?: boolean;
}

function formatTimeUntil(minutes: number): string {
  if (minutes < 1) return 'Starting now';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function NextMeetingTile({ meeting, isLoading }: NextMeetingTileProps) {
  const [countdown, setCountdown] = useState(meeting?.minutes_until || 0);

  useEffect(() => {
    if (!meeting) return;

    setCountdown(meeting.minutes_until);

    const interval = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, [meeting]);

  if (isLoading) {
    return (
      <BentoCard title="Next Meeting" icon={<Calendar className="h-5 w-5" />}>
        <div className="flex flex-col gap-3">
          <div className="h-6 w-32 animate-pulse rounded bg-muted" />
          <div className="h-8 w-24 animate-pulse rounded bg-muted" />
        </div>
      </BentoCard>
    );
  }

  if (!meeting) {
    return (
      <BentoCard title="Next Meeting" icon={<Calendar className="h-5 w-5" />}>
        <div className="flex flex-col items-center justify-center gap-2 py-4 text-muted-foreground">
          <Calendar className="h-8 w-8 opacity-50" />
          <p>No upcoming meetings</p>
        </div>
      </BentoCard>
    );
  }

  const isUrgent = countdown <= 15;
  const isImminent = countdown <= 5;

  return (
    <BentoCard
      title="Next Meeting"
      icon={<Calendar className="h-5 w-5" />}
      className={isImminent ? 'ring-2 ring-accent' : ''}
    >
      <div className="flex flex-col gap-4">
        <div>
          <h3 className="text-lg font-semibold line-clamp-2 text-foreground">{meeting.title}</h3>
          <div className="mt-1 flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {formatTime(meeting.start_time)}
            </span>
            <span className="flex items-center gap-1">
              <Users className="h-4 w-4" />
              {meeting.attendee_count} attendee{meeting.attendee_count !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div
            className={`text-2xl font-bold ${
              isImminent
                ? 'text-destructive'
                : isUrgent
                ? 'text-accent'
                : 'text-foreground'
            }`}
          >
            {formatTimeUntil(countdown)}
          </div>

          {meeting.meeting_link && (
            <Button
              size="sm"
              className="bg-accent hover:bg-accent/90 text-accent-foreground font-semibold"
              asChild
            >
              <a href={meeting.meeting_link} target="_blank" rel="noopener noreferrer">
                Join <ExternalLink className="ml-1 h-4 w-4" />
              </a>
            </Button>
          )}
        </div>
      </div>
    </BentoCard>
  );
}
