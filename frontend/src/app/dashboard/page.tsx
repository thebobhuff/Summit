'use client';

import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { BentoGrid } from '@/components/bento/BentoGrid';
import { BentoCard } from '@/components/bento/BentoCard';
import { BriefingTile } from '@/components/bento/BriefingTile';
import { NextMeetingTile } from '@/components/bento/NextMeetingTile';
import { InboxPulseTile } from '@/components/bento/InboxPulseTile';
import { QuickActionsTile } from '@/components/bento/QuickActionsTile';
import { useBriefing } from '@/hooks/useBriefing';
import { AlertTriangle, CheckSquare, Calendar } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default function DashboardPage() {
  const { briefing, isLoading, error, refresh, isRefreshing } = useBriefing();

  return (
    <ProtectedRoute>
      <DashboardLayout>
        {error && (
          <div className="mb-4 rounded-lg bg-destructive/10 p-4 text-destructive border border-destructive/20">
            <p className="font-medium">Error loading dashboard</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        <BentoGrid>
          {/* Main Briefing - 2 columns */}
          <BriefingTile
            greeting={briefing?.greeting || ''}
            summary={briefing?.summary || ''}
            isLoading={isLoading}
          />

          {/* Next Meeting */}
          <NextMeetingTile meeting={briefing?.next_meeting || null} isLoading={isLoading} />

          {/* Inbox Pulse */}
          <InboxPulseTile stats={briefing?.email_stats || null} isLoading={isLoading} />

          {/* Quick Actions */}
          <QuickActionsTile onRefresh={refresh} isRefreshing={isRefreshing} />

          {/* Task Stats */}
          <BentoCard title="Tasks" icon={<CheckSquare className="h-5 w-5" />}>
            {isLoading ? (
              <div className="space-y-3">
                <div className="h-4 w-full animate-pulse rounded bg-muted" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">To Do</span>
                  <span className="font-semibold text-foreground">{briefing?.task_stats.todo_count || 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">In Progress</span>
                  <span className="font-semibold text-foreground">
                    {briefing?.task_stats.in_progress_count || 0}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Done Today</span>
                  <span className="font-semibold text-green-600 dark:text-green-400">
                    {briefing?.task_stats.done_today || 0}
                  </span>
                </div>
                {(briefing?.task_stats.overdue_count || 0) > 0 && (
                  <div className="flex items-center justify-between text-destructive">
                    <span>Overdue</span>
                    <span className="font-semibold">{briefing?.task_stats.overdue_count}</span>
                  </div>
                )}
              </div>
            )}
          </BentoCard>

          {/* Today's Schedule */}
          <BentoCard
            title="Today's Schedule"
            icon={<Calendar className="h-5 w-5" />}
            colSpan={2}
          >
            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-12 animate-pulse rounded bg-muted"
                  />
                ))}
              </div>
            ) : briefing?.today_meetings.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">
                No meetings scheduled for today
              </p>
            ) : (
              <div className="space-y-2">
                {briefing?.today_meetings.slice(0, 5).map((meeting) => (
                  <div
                    key={meeting.id}
                    className={`flex items-center justify-between rounded-lg p-3 ${
                      meeting.has_conflict
                        ? 'bg-destructive/10 border border-destructive/20'
                        : 'bg-muted border border-border'
                    }`}
                  >
                    <div className="flex-1">
                      <p className="font-medium line-clamp-1 text-foreground">{meeting.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(meeting.start_time).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        -{' '}
                        {new Date(meeting.end_time).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    {meeting.has_conflict && (
                      <AlertTriangle className="h-5 w-5 text-destructive" />
                    )}
                    {meeting.meeting_link && (
                      <a
                        href={meeting.meeting_link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 text-sm text-accent hover:underline font-medium"
                      >
                        Join
                      </a>
                    )}
                  </div>
                ))}
                {(briefing?.today_meetings.length || 0) > 5 && (
                  <p className="text-center text-sm text-muted-foreground">
                    +{(briefing?.today_meetings.length || 0) - 5} more meetings
                  </p>
                )}
              </div>
            )}
          </BentoCard>
        </BentoGrid>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
