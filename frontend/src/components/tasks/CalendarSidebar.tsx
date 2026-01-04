'use client';

import { useState, useMemo } from 'react';
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameDay,
  isToday,
  addWeeks,
  subWeeks,
} from 'date-fns';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Calendar, Clock } from 'lucide-react';

interface Meeting {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  has_conflict?: boolean;
}

interface CalendarSidebarProps {
  meetings?: Meeting[];
  onDateSelect?: (date: Date) => void;
  onMeetingClick?: (meetingId: string) => void;
  selectedDate?: Date;
}

export function CalendarSidebar({
  meetings = [],
  onDateSelect,
  onMeetingClick,
  selectedDate: propSelectedDate,
}: CalendarSidebarProps) {
  const [currentWeekStart, setCurrentWeekStart] = useState(() =>
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [selectedDate, setSelectedDate] = useState<Date>(propSelectedDate || new Date());

  // Generate week days
  const weekDays = useMemo(() => {
    return eachDayOfInterval({
      start: currentWeekStart,
      end: endOfWeek(currentWeekStart, { weekStartsOn: 1 }),
    });
  }, [currentWeekStart]);

  // Get meetings for selected date
  const selectedDateMeetings = useMemo(() => {
    return meetings.filter((meeting) =>
      isSameDay(new Date(meeting.start_time), selectedDate)
    ).sort((a, b) =>
      new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
    );
  }, [meetings, selectedDate]);

  // Check if a date has meetings
  const hasMeetings = (date: Date): boolean => {
    return meetings.some((meeting) =>
      isSameDay(new Date(meeting.start_time), date)
    );
  };

  const handlePrevWeek = () => {
    setCurrentWeekStart((prev) => subWeeks(prev, 1));
  };

  const handleNextWeek = () => {
    setCurrentWeekStart((prev) => addWeeks(prev, 1));
  };

  const handleDateClick = (date: Date) => {
    setSelectedDate(date);
    onDateSelect?.(date);
  };

  return (
    <Card className="h-fit">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Calendar
          </span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handlePrevWeek}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleNextWeek}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Week view */}
        <div className="grid grid-cols-7 gap-1 text-center">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
            <div key={i} className="text-xs font-medium text-muted-foreground">
              {day}
            </div>
          ))}
          {weekDays.map((date) => {
            const isSelected = isSameDay(date, selectedDate);
            const isTodayDate = isToday(date);
            const hasEvents = hasMeetings(date);

            return (
              <button
                key={date.toISOString()}
                onClick={() => handleDateClick(date)}
                className={`relative flex h-8 w-8 items-center justify-center rounded-full text-sm transition-colors ${
                  isSelected
                    ? 'bg-primary text-primary-foreground'
                    : isTodayDate
                    ? 'bg-accent/20 text-accent font-medium'
                    : 'hover:bg-muted'
                }`}
              >
                {format(date, 'd')}
                {hasEvents && !isSelected && (
                  <span className="absolute bottom-0.5 h-1 w-1 rounded-full bg-accent" />
                )}
              </button>
            );
          })}
        </div>

        {/* Selected date meetings */}
        <div className="border-t pt-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            {format(selectedDate, 'EEEE, MMMM d')}
          </p>

          {selectedDateMeetings.length === 0 ? (
            <p className="text-sm text-muted-foreground">No meetings</p>
          ) : (
            <div className="space-y-2">
              {selectedDateMeetings.map((meeting) => (
                <button
                  key={meeting.id}
                  onClick={() => onMeetingClick?.(meeting.id)}
                  className={`flex w-full items-start gap-2 rounded-lg p-2 text-left transition-colors hover:bg-muted ${
                    meeting.has_conflict ? 'border-l-2 border-destructive' : ''
                  }`}
                >
                  <Clock className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{meeting.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(meeting.start_time), 'h:mm a')} -{' '}
                      {format(new Date(meeting.end_time), 'h:mm a')}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Quick actions */}
        <div className="border-t pt-3">
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => onDateSelect?.(selectedDate)}
          >
            Block time on {format(selectedDate, 'MMM d')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
