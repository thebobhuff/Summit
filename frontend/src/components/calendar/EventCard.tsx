'use client';

import { CalendarEvent } from '@/hooks/useCalendar';
import { Card } from '@/components/ui/card';
import { Clock, MapPin, Users, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface EventCardProps {
  event: CalendarEvent;
  onClick?: () => void;
  compact?: boolean;
}

export function EventCard({ event, onClick, compact = false }: EventCardProps) {
  const startTime = new Date(event.start_time);
  const endTime = new Date(event.end_time);

  const formatTime = (date: Date) => {
    return format(date, 'h:mm a');
  };

  const getEventColor = () => {
    if (event.has_conflicts) return 'border-l-destructive bg-destructive/10';
    if (event.status === 'tentative') return 'border-l-yellow-500 bg-yellow-500/10';
    if (event.status === 'confirmed') return 'border-l-primary bg-primary/10';
    return 'border-l-primary bg-card';
  };

  if (compact) {
    return (
      <div
        onClick={onClick}
        className={cn(
          'cursor-pointer rounded-md border-l-4 p-2 text-xs transition-all hover:shadow-md',
          getEventColor()
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="font-semibold truncate text-foreground">
              {event.title || event.summary || '(No title)'}
            </p>
            <div className="flex items-center gap-1 text-muted-foreground mt-0.5">
              <Clock className="h-3 w-3 flex-shrink-0" />
              <span className="truncate">
                {event.is_all_day ? 'All day' : `${formatTime(startTime)} - ${formatTime(endTime)}`}
              </span>
            </div>
          </div>
          {event.has_conflicts && (
            <AlertCircle className="h-3 w-3 text-destructive flex-shrink-0" />
          )}
        </div>
      </div>
    );
  }

  return (
    <Card
      onClick={onClick}
      className={cn(
        'cursor-pointer border-l-4 p-4 transition-all hover:shadow-lg',
        getEventColor()
      )}
    >
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-lg text-foreground">
            {event.title || event.summary || '(No title)'}
          </h3>
          {event.has_conflicts && (
            <div className="flex items-center gap-1 text-destructive text-sm">
              <AlertCircle className="h-4 w-4" />
              <span>Conflict</span>
            </div>
          )}
        </div>

        {/* Time */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          {event.is_all_day ? (
            <span>All day</span>
          ) : (
            <span>
              {formatTime(startTime)} - {formatTime(endTime)}
            </span>
          )}
        </div>

        {/* Location */}
        {event.location && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4" />
            <span className="truncate">{event.location}</span>
          </div>
        )}

        {/* Attendees */}
        {event.attendees && event.attendees.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Users className="h-4 w-4" />
            <span>{event.attendees.length} attendee{event.attendees.length > 1 ? 's' : ''}</span>
          </div>
        )}

        {/* Description preview */}
        {event.description && !compact && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {event.description}
          </p>
        )}
      </div>
    </Card>
  );
}
