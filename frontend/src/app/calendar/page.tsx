'use client';

import { useState } from 'react';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Calendar, List } from 'lucide-react';
import { useCalendar, CalendarEvent } from '@/hooks/useCalendar';
import { CalendarGrid } from '@/components/calendar/CalendarGrid';
import { EventDetailsModal } from '@/components/calendar/EventDetailsModal';
import { format } from 'date-fns';

export default function CalendarPage() {
  const {
    events,
    isLoading,
    isSyncing,
    error,
    startDate,
    endDate,
    syncCalendar,
    goToToday,
    goToPreviousWeek,
    goToNextWeek,
  } = useCalendar();

  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [view, setView] = useState<'week' | 'day'>('week');

  const handleEventClick = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setTimeout(() => setSelectedEvent(null), 300);
  };

  const handleSync = async () => {
    await syncCalendar(14);
  };

  const handleNewEvent = () => {
    window.open('https://calendar.google.com/calendar/u/0/r/eventedit', '_blank');
  };

  const dateRangeText = () => {
    if (view === 'week') {
      const start = format(startDate, 'MMM d');
      const end = format(endDate, 'MMM d, yyyy');
      return `${start} - ${end}`;
    }
    return format(startDate, 'MMMM d, yyyy');
  };

  return (
    <ProtectedRoute>
      <DashboardLayout>
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">Calendar</h1>
            <p className="text-muted-foreground">
              {dateRangeText()}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View toggle */}
            <div className="flex items-center border border-border rounded-md">
              <Button
                variant={view === 'week' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setView('week')}
                className="rounded-r-none"
              >
                <Calendar className="h-4 w-4 mr-1" />
                Week
              </Button>
              <Button
                variant={view === 'day' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setView('day')}
                className="rounded-l-none"
              >
                <List className="h-4 w-4 mr-1" />
                Day
              </Button>
            </div>

            {/* Navigation */}
            <Button
              variant="outline"
              size="icon"
              onClick={goToPreviousWeek}
              disabled={isLoading}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" onClick={goToToday} disabled={isLoading}>
              Today
            </Button>
            <Button
              variant="outline"
              size="icon"
              onClick={goToNextWeek}
              disabled={isLoading}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>

            {/* Sync */}
            <Button
              variant="outline"
              onClick={handleSync}
              disabled={isSyncing || isLoading}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync
            </Button>

            {/* New Event */}
            <Button className="bg-accent hover:bg-accent/90" onClick={handleNewEvent}>
              <Plus className="mr-2 h-4 w-4" />
              New Event
            </Button>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 rounded-lg bg-red-50 dark:bg-red-900/20 p-4 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
            <p>{error}</p>
          </div>
        )}

        {/* Calendar */}
        <Card>
          <CardContent className="p-6">
            {isLoading && events.length === 0 ? (
              <div className="flex items-center justify-center h-96">
                <div className="text-center">
                  <div className="h-12 w-12 mx-auto animate-spin rounded-full border-4 border-accent border-t-transparent" />
                  <p className="mt-4 text-muted-foreground">Loading calendar events...</p>
                </div>
              </div>
            ) : (
              <CalendarGrid
                events={events}
                startDate={startDate}
                endDate={endDate}
                onEventClick={handleEventClick}
                view={view}
              />
            )}
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground">{events.length}</p>
                <p className="text-sm text-muted-foreground">Total Events</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground">
                  {events.filter(e => e.has_conflicts).length}
                </p>
                <p className="text-sm text-muted-foreground">Conflicts</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-foreground">
                  {events.filter(e => new Date(e.start_time) > new Date()).length}
                </p>
                <p className="text-sm text-muted-foreground">Upcoming</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Event Details Modal */}
        <EventDetailsModal
          event={selectedEvent}
          open={isModalOpen}
          onClose={handleCloseModal}
        />
      </DashboardLayout>
    </ProtectedRoute>
  );
}
