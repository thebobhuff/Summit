'use client';

import { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Sparkles,
  Calendar,
  Zap,
  Loader2,
  ChevronRight,
} from 'lucide-react';
import { IntelligenceFeed } from '@/components/intelligence/IntelligenceFeed';
import { DossierView } from '@/components/intelligence/DossierView';
import { useIntelligence } from '@/hooks/useIntelligence';
import { useDossier } from '@/hooks/useDossier';
import { format } from 'date-fns';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

export default function IntelligencePage() {
  const [activeTab, setActiveTab] = useState('feed');
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);

  const {
    feed,
    quickBrief,
    isLoading: isFeedLoading,
    isBriefLoading,
    error: feedError,
    refresh: refreshFeed,
    loadQuickBrief,
  } = useIntelligence();

  const {
    dossier,
    upcomingDossiers,
    isLoading: isDossierLoading,
    isLoadingUpcoming,
    loadDossier,
    loadUpcomingDossiers,
    clearDossier,
  } = useDossier();

  // Load quick brief and upcoming dossiers on mount
  useEffect(() => {
    loadQuickBrief();
    loadUpcomingDossiers(24);
  }, [loadQuickBrief, loadUpcomingDossiers]);

  const handleMeetingSelect = async (meetingId: string) => {
    setSelectedMeetingId(meetingId);
    await loadDossier(meetingId);
  };

  const handleRefreshDossier = async () => {
    if (selectedMeetingId) {
      await loadDossier(selectedMeetingId, true);
    }
  };

  const handleBackToList = () => {
    setSelectedMeetingId(null);
    clearDossier();
  };

  return (
    <ProtectedRoute>
      <DashboardLayout>
        <div className="container mx-auto p-6 space-y-6">
          {/* Page header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Intelligence</h1>
              <p className="text-muted-foreground">Your personalized insights and meeting dossiers</p>
            </div>
          </div>

          {/* Quick Brief Card */}
          {quickBrief && !isBriefLoading && (
            <Card className="bg-gradient-to-r from-primary/10 to-accent/10 border-primary/20">
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Zap className="h-4 w-4 text-accent" />
                  Quick Brief
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <p className="font-semibold text-primary">{quickBrief.headline}</p>
                {quickBrief.immediate_priorities.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-muted-foreground">Immediate Priorities:</p>
                    <ul className="mt-1 space-y-1">
                      {quickBrief.immediate_priorities.slice(0, 3).map((priority, i) => (
                        <li key={i} className="text-sm text-foreground flex items-center gap-2">
                          <ChevronRight className="h-3 w-3 text-accent" />
                          {priority}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p className="text-sm text-primary/80 mt-3 italic">
                  Suggested focus: {quickBrief.suggested_focus}
                </p>
              </CardContent>
            </Card>
          )}

          {/* Main content tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-2 max-w-md">
              <TabsTrigger value="feed" className="flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Insights Feed
              </TabsTrigger>
              <TabsTrigger value="dossiers" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Meeting Dossiers
              </TabsTrigger>
            </TabsList>

            <TabsContent value="feed" className="mt-6">
              {feedError ? (
                <Card className="border-destructive/20 bg-destructive/10">
                  <CardContent className="py-8 text-center">
                    <p className="text-destructive">{feedError}</p>
                    <Button variant="outline" className="mt-4" onClick={refreshFeed}>
                      Try Again
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <IntelligenceFeed
                  items={feed?.items || []}
                  isLoading={isFeedLoading}
                  summary={feed?.summary}
                  attentionNeeded={feed?.attention_needed}
                  trendingTopics={feed?.trending_topics}
                  onRefresh={refreshFeed}
                />
              )}
            </TabsContent>

            <TabsContent value="dossiers" className="mt-6">
              {selectedMeetingId && dossier ? (
                <div className="space-y-4">
                  <Button variant="ghost" onClick={handleBackToList}>
                    Back to upcoming meetings
                  </Button>
                  <DossierView
                    meeting={dossier.meeting || {
                      id: selectedMeetingId,
                      title: 'Meeting',
                      start_time: new Date().toISOString(),
                    }}
                    dossier={dossier.dossier}
                    isLoading={isDossierLoading}
                    onRefresh={handleRefreshDossier}
                    generatedAt={dossier.generated_at}
                  />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-semibold">Upcoming Meetings</h2>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => loadUpcomingDossiers(24)}
                      disabled={isLoadingUpcoming}
                    >
                      {isLoadingUpcoming ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        'Refresh'
                      )}
                    </Button>
                  </div>

                  {isLoadingUpcoming ? (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : upcomingDossiers.length === 0 ? (
                    <Card>
                      <CardContent className="py-12 text-center">
                        <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                        <p className="text-muted-foreground">No upcoming meetings in the next 24 hours</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Dossiers will be generated automatically before your meetings
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      {upcomingDossiers.map((item) => (
                        <Card
                          key={item.meeting.id}
                          className="cursor-pointer hover:shadow-md transition-shadow"
                          onClick={() => handleMeetingSelect(item.meeting.id)}
                        >
                          <CardHeader className="py-3 px-4">
                            <CardTitle className="text-sm truncate">
                              {item.meeting.title}
                            </CardTitle>
                          </CardHeader>
                          <CardContent className="px-4 pb-4 pt-0">
                            <p className="text-sm text-muted-foreground">
                              {format(new Date(item.meeting.start_time), 'EEE, MMM d, h:mm a')}
                            </p>
                            {item.meeting.location && (
                              <p className="text-xs text-muted-foreground truncate mt-1">
                                {item.meeting.location}
                              </p>
                            )}
                            <div className="mt-3 flex items-center justify-between">
                              <span className="text-xs text-green-600 dark:text-green-400">Dossier ready</span>
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </DashboardLayout>
    </ProtectedRoute>
  );
}
