'use client';

import { CalendarEvent } from '@/hooks/useCalendar';
import { EventCard } from './EventCard';
import { Card } from '@/components/ui/card';
import { format, isSameDay, startOfWeek, endOfWeek, eachDayOfInterval, isToday } from 'date-fns';
import { cn } from '@/lib/utils';

interface CalendarGridProps {
  events: CalendarEvent[];
  startDate: Date;
  endDate: Date;
  onEventClick?: (event: CalendarEvent) => void;
  view?: 'week' | 'day';
}

export function CalendarGrid({
  events,
  startDate,
  endDate,
  onEventClick,
  view = 'week'
}: CalendarGridProps) {
  // Get days to display
  const days = eachDayOfInterval({
    start: view === 'week' ? startOfWeek(startDate, { weekStartsOn: 0 }) : startDate,
    end: view === 'week' ? endOfWeek(endDate, { weekStartsOn: 0 }) : startDate,
  });

  // Group events by day
  const eventsByDay = events.reduce((acc, event) => {
    const eventDate = new Date(event.start_time);
    const dayKey = format(eventDate, 'yyyy-MM-dd');

    if (!acc[dayKey]) {
      acc[dayKey] = [];
    }
    acc[dayKey].push(event);
    return acc;
  }, {} as Record<string, CalendarEvent[]>);

  // Sort events by start time within each day
  Object.keys(eventsByDay).forEach(dayKey => {
    eventsByDay[dayKey].sort((a, b) => {
      return new Date(a.start_time).getTime() - new Date(b.start_time).getTime();
    });
  });

  if (view === 'day') {
    const dayKey = format(startDate, 'yyyy-MM-dd');
    const dayEvents = eventsByDay[dayKey] || [];

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-foreground">
            {format(startDate, 'EEEE, MMMM d, yyyy')}
          </h2>
          <span className="text-sm text-muted-foreground">
            {dayEvents.length} event{dayEvents.length !== 1 ? 's' : ''}
          </span>
        </div>

        {dayEvents.length === 0 ? (
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No events scheduled for this day</p>
          </Card>
        ) : (
          <div className="space-y-3">
            {dayEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onClick={() => onEventClick?.(event)}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Week view
  return (
    <div className="grid grid-cols-7 gap-2">
      {/* Day headers */}
      {days.map((day) => (
        <div
          key={day.toISOString()}
          className={cn(
            'text-center p-2 border-b border-border',
            isToday(day) && 'bg-accent/10'
          )}
        >
          <div className="font-semibold text-sm text-foreground">
            {format(day, 'EEE')}
          </div>
          <div
            className={cn(
              'text-2xl font-bold mt-1',
              isToday(day) ? 'text-accent' : 'text-muted-foreground'
            )}
          >
            {format(day, 'd')}
          </div>
        </div>
      ))}

      {/* Event cells */}
      {days.map((day) => {
        const dayKey = format(day, 'yyyy-MM-dd');
        const dayEvents = eventsByDay[dayKey] || [];

        return (
          <Card
            key={dayKey}
            className={cn(
              'min-h-[150px] p-2',
              isToday(day) && 'border-accent border-2'
            )}
          >
            <div className="space-y-2">
              {dayEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center mt-4">No events</p>
              ) : (
                dayEvents.map((event) => (
                  <EventCard
                    key={event.id}
                    event={event}
                    onClick={() => onEventClick?.(event)}
                    compact
                  />
                ))
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
