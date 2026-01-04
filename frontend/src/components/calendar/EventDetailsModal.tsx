'use client';

import { CalendarEvent } from '@/hooks/useCalendar';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Clock, MapPin, Users, Calendar, AlertCircle, ExternalLink, Repeat } from 'lucide-react';
import { format } from 'date-fns';

interface EventDetailsModalProps {
  event: CalendarEvent | null;
  open: boolean;
  onClose: () => void;
}

export function EventDetailsModal({ event, open, onClose }: EventDetailsModalProps) {
  if (!event) return null;

  const startTime = new Date(event.start_time);
  const endTime = new Date(event.end_time);

  const formatDateTime = (date: Date) => {
    return format(date, 'EEEE, MMMM d, yyyy \'at\' h:mm a');
  };

  const formatTime = (date: Date) => {
    return format(date, 'h:mm a');
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl">{event.title || event.summary || '(No title)'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 mt-4">
          {/* Conflict Warning */}
          {event.has_conflicts && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
              <AlertCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
              <div>
                <p className="font-semibold text-red-700 dark:text-red-400">
                  Scheduling Conflict
                </p>
                <p className="text-sm text-red-600 dark:text-red-300">
                  This event overlaps with another event in your calendar
                </p>
              </div>
            </div>
          )}

          {/* Time */}
          <div className="flex items-start gap-3">
            <Clock className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
            <div>
              {event.is_all_day ? (
                <div>
                  <p className="font-medium text-foreground">All day</p>
                  <p className="text-sm text-muted-foreground">
                    {format(startTime, 'EEEE, MMMM d, yyyy')}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-medium text-foreground">
                    {formatTime(startTime)} - {formatTime(endTime)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {format(startTime, 'EEEE, MMMM d, yyyy')}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Recurring */}
          {event.is_recurring && (
            <div className="flex items-center gap-3">
              <Repeat className="h-5 w-5 text-muted-foreground flex-shrink-0" />
              <div>
                <p className="font-medium text-foreground">Recurring event</p>
                {event.recurrence_rule && (
                  <p className="text-sm text-muted-foreground">{event.recurrence_rule}</p>
                )}
              </div>
            </div>
          )}

          {/* Location */}
          {event.location && (
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-foreground">Location</p>
                <p className="text-sm text-muted-foreground">{event.location}</p>
              </div>
            </div>
          )}

          {/* Organizer */}
          {event.organizer_name && (
            <div className="flex items-start gap-3">
              <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-foreground">Organizer</p>
                <p className="text-sm text-muted-foreground">
                  {event.organizer_name}
                  {event.organizer_email && ` (${event.organizer_email})`}
                </p>
              </div>
            </div>
          )}

          {/* Attendees */}
          {event.attendees && event.attendees.length > 0 && (
            <div className="flex items-start gap-3">
              <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-medium text-foreground mb-2">
                  Attendees ({event.attendees.length})
                </p>
                <div className="space-y-1">
                  {event.attendees.slice(0, 10).map((attendee, index) => (
                    <p key={index} className="text-sm text-muted-foreground">
                      {attendee}
                    </p>
                  ))}
                  {event.attendees.length > 10 && (
                    <p className="text-sm text-muted-foreground italic">
                      +{event.attendees.length - 10} more
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          <Separator />

          {/* Description */}
          {event.description && (
            <div>
              <p className="font-medium text-foreground mb-2">Description</p>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {event.description}
                </p>
              </div>
            </div>
          )}

          {/* Status */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Status:</span>
            <span className={`font-medium ${
              event.status === 'confirmed' ? 'text-green-600 dark:text-green-400' :
              event.status === 'tentative' ? 'text-yellow-600 dark:text-yellow-400' :
              'text-muted-foreground'
            }`}>
              {event.status.charAt(0).toUpperCase() + event.status.slice(1)}
            </span>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                window.open(
                  `https://calendar.google.com/calendar/event?eid=${event.google_event_id}`,
                  '_blank'
                );
              }}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              Open in Google Calendar
            </Button>
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
