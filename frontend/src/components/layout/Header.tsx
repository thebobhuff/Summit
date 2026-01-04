'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, Menu, Bell, FileText, Calendar, Clock, WifiOff, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';
import { format, differenceInMinutes } from 'date-fns';
import { getPendingCount, processQueue } from '@/lib/offlineQueue';
import { ThemeToggle } from './ThemeToggle';

interface UpcomingMeeting {
  id: string;
  title: string;
  start_time: string;
  has_dossier: boolean;
}

interface HeaderProps {
  onMenuClick?: () => void;
  onCollapseClick?: () => void;
  collapsed?: boolean;
}

export function Header({ onMenuClick, onCollapseClick, collapsed }: HeaderProps) {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [upcomingMeetings, setUpcomingMeetings] = useState<UpcomingMeeting[]>([]);
  const [hasNotifications, setHasNotifications] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingActions, setPendingActions] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  // Track online/offline status
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateOnlineStatus = () => setIsOnline(navigator.onLine);
    const updatePendingCount = () => setPendingActions(getPendingCount());

    // Set initial state
    updateOnlineStatus();
    updatePendingCount();

    // Listen for online/offline events
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);

    // Process queue when coming back online
    const handleOnline = async () => {
      updateOnlineStatus();
      const pending = getPendingCount();
      if (pending > 0) {
        setIsSyncing(true);
        try {
          await processQueue(async (action) => {
            try {
              const response = await fetch(`/api${action.endpoint}`, {
                method: action.method,
                headers: { 'Content-Type': 'application/json' },
                body: action.payload ? JSON.stringify(action.payload) : undefined,
              });
              return response.ok;
            } catch {
              return false;
            }
          });
        } finally {
          setIsSyncing(false);
          updatePendingCount();
        }
      }
    };

    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  // Fetch upcoming meetings for dossier notifications
  const fetchUpcomingMeetings = useCallback(async () => {
    if (!user) return;

    try {
      const response = await api.get<{
        success: boolean;
        data: { dossiers: Array<{ meeting: UpcomingMeeting }> };
      }>('/api/intelligence/upcoming-dossiers?hours_ahead=4');

      if (response.success && response.data.dossiers) {
        const meetings = response.data.dossiers.map((d) => ({
          ...d.meeting,
          has_dossier: true,
        }));
        setUpcomingMeetings(meetings);

        // Check for meetings within 30 minutes
        const now = new Date();
        const soonMeetings = meetings.filter((m) => {
          const meetingTime = new Date(m.start_time);
          const minutesUntil = differenceInMinutes(meetingTime, now);
          return minutesUntil > 0 && minutesUntil <= 30;
        });
        setHasNotifications(soonMeetings.length > 0);
      }
    } catch (err) {
      console.error('Failed to fetch upcoming meetings:', err);
    }
  }, [user]);

  // Fetch on mount and periodically
  useEffect(() => {
    fetchUpcomingMeetings();
    const interval = setInterval(fetchUpcomingMeetings, 5 * 60 * 1000); // Every 5 minutes
    return () => clearInterval(interval);
  }, [fetchUpcomingMeetings]);

  const handleDossierClick = (meetingId: string) => {
    router.push(`/intelligence?meeting=${meetingId}`);
  };

  const getTimeUntil = (startTime: string) => {
    const now = new Date();
    const meetingTime = new Date(startTime);
    const minutes = differenceInMinutes(meetingTime, now);

    if (minutes <= 0) return 'Now';
    if (minutes < 60) return `${minutes}m`;
    return format(meetingTime, 'h:mm a');
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-14 items-center px-4 md:px-6">
        {/* Mobile menu button */}
        <Button
          variant="ghost"
          size="icon"
          className="mr-2 md:hidden"
          onClick={onMenuClick}
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">Toggle menu</span>
        </Button>

        {/* Desktop collapse button */}
        <Button
          variant="ghost"
          size="icon"
          className="hidden md:flex mr-2"
          onClick={onCollapseClick}
        >
          <Menu className="h-5 w-5" />
          <span className="sr-only">Toggle sidebar</span>
        </Button>

        {/* Logo */}
        <div className="flex items-center gap-2">
          <span className="text-xl font-bold text-primary">Summit</span>
        </div>

        {/* Offline indicator */}
        {(!isOnline || isSyncing || pendingActions > 0) && (
          <div className="flex items-center gap-2 ml-4">
            {!isOnline ? (
              <Badge variant="secondary" className="bg-destructive/10 text-destructive border-destructive/20">
                <WifiOff className="h-3 w-3 mr-1" />
                Offline
              </Badge>
            ) : isSyncing ? (
              <Badge variant="secondary" className="bg-primary/10 text-primary border-primary/20">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Syncing...
              </Badge>
            ) : pendingActions > 0 ? (
              <Badge variant="secondary" className="bg-accent/10 text-accent border-accent/20">
                {pendingActions} pending
              </Badge>
            ) : null}
          </div>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Right side actions */}
        <div className="flex items-center gap-2">
          <ThemeToggle />
          
          {/* Notifications dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="relative">
                <Bell className="h-5 w-5" />
                {hasNotifications && (
                  <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-accent" />
                )}
                <span className="sr-only">Notifications</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80">
              <DropdownMenuLabel className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Upcoming Meetings
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {upcomingMeetings.length === 0 ? (
                <div className="px-2 py-4 text-center text-sm text-muted-foreground">
                  No upcoming meetings in the next 4 hours
                </div>
              ) : (
                upcomingMeetings.slice(0, 5).map((meeting) => {
                  const minutesUntil = differenceInMinutes(
                    new Date(meeting.start_time),
                    new Date()
                  );
                  const isImminient = minutesUntil > 0 && minutesUntil <= 30;

                  return (
                    <DropdownMenuItem
                      key={meeting.id}
                      className="flex items-start gap-3 p-3 cursor-pointer"
                      onClick={() => handleDossierClick(meeting.id)}
                    >
                      <div className={`mt-0.5 ${isImminient ? 'text-accent' : 'text-muted-foreground'}`}>
                        <Clock className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate text-foreground">{meeting.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`text-xs ${isImminient ? 'text-accent font-medium' : 'text-muted-foreground'}`}>
                            {getTimeUntil(meeting.start_time)}
                          </span>
                          {meeting.has_dossier && (
                            <Badge variant="secondary" className="text-xs h-5">
                              <FileText className="h-3 w-3 mr-1" />
                              Dossier
                            </Badge>
                          )}
                        </div>
                      </div>
                    </DropdownMenuItem>
                  );
                })
              )}
              {upcomingMeetings.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-center text-sm text-primary justify-center"
                    onClick={() => router.push('/intelligence')}
                  >
                    View all in Intelligence
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* User menu */}
          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden md:block text-sm">
                <span className="text-muted-foreground">{user.email}</span>
              </div>
              {user.user_metadata?.avatar_url && (
                <img
                  src={user.user_metadata.avatar_url}
                  alt="Avatar"
                  className="h-8 w-8 rounded-full"
                />
              )}
              <Button variant="ghost" size="icon" onClick={signOut}>
                <LogOut className="h-5 w-5" />
                <span className="sr-only">Sign out</span>
              </Button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
