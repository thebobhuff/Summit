'use client';

import {
  Users,
  MessageSquare,
  Target,
  AlertTriangle,
  Lightbulb,
  CheckSquare,
  Clock,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { format } from 'date-fns';

interface AttendeeProfile {
  name: string;
  role?: string;
  relationship_notes?: string;
  recent_interactions?: string;
  pending_items?: string[];
}

interface DiscussionTopic {
  topic: string;
  context: string;
  suggested_approach?: string;
}

interface DossierData {
  summary: string;
  key_talking_points: string[];
  attendee_profiles: AttendeeProfile[];
  discussion_topics: DiscussionTopic[];
  potential_risks: string[];
  opportunities: string[];
  preparation_checklist: string[];
}

interface MeetingData {
  id: string;
  title: string;
  start_time: string;
  end_time?: string;
  location?: string;
}

interface DossierViewProps {
  meeting: MeetingData;
  dossier: DossierData;
  isLoading?: boolean;
  onRefresh?: () => void;
  generatedAt?: string;
}

export function DossierView({
  meeting,
  dossier,
  isLoading = false,
  onRefresh,
  generatedAt,
}: DossierViewProps) {
  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-4">
      {/* Meeting Header */}
      <Card>
        <CardHeader className="py-3 px-4">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-lg">{meeting.title}</CardTitle>
              <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Clock className="h-4 w-4" />
                  <span>
                    {format(new Date(meeting.start_time), 'EEEE, MMM d, h:mm a')}
                  </span>
                </div>
                {meeting.location && (
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    <span>{meeting.location}</span>
                  </div>
                )}
              </div>
            </div>
            {onRefresh && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRefresh}
                disabled={isLoading}
              >
                <RefreshCw className={`h-4 w-4 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4 pt-0">
          <p className="text-sm text-foreground">{dossier.summary}</p>
          {generatedAt && (
            <p className="text-xs text-muted-foreground mt-2">
              Generated: {format(new Date(generatedAt), 'MMM d, h:mm a')}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Key Talking Points */}
      {dossier.key_talking_points.length > 0 && (
        <Card>
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Key Talking Points
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <ul className="space-y-2">
              {dossier.key_talking_points.map((point, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <span className="flex-shrink-0 h-5 w-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">
                    {index + 1}
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Attendee Profiles */}
      {dossier.attendee_profiles.length > 0 && (
        <Card>
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Users className="h-4 w-4" />
              Attendees
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <ScrollArea className="max-h-64">
              <div className="space-y-4">
                {dossier.attendee_profiles.map((attendee, index) => (
                  <div key={index}>
                    <div className="flex items-start gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback className="bg-primary/10 text-primary">
                          {getInitials(attendee.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm">{attendee.name}</p>
                          {attendee.role && (
                            <Badge variant="secondary" className="text-xs">
                              {attendee.role}
                            </Badge>
                          )}
                        </div>
                        {attendee.relationship_notes && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {attendee.relationship_notes}
                          </p>
                        )}
                        {attendee.recent_interactions && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Recent: {attendee.recent_interactions}
                          </p>
                        )}
                        {attendee.pending_items && attendee.pending_items.length > 0 && (
                          <div className="mt-2">
                            <p className="text-xs font-medium text-accent">Pending Items:</p>
                            <ul className="list-disc list-inside text-xs text-muted-foreground">
                              {attendee.pending_items.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                    {index < dossier.attendee_profiles.length - 1 && (
                      <Separator className="my-3" />
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Discussion Topics */}
      {dossier.discussion_topics.length > 0 && (
        <Card>
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="h-4 w-4" />
              Discussion Topics
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <div className="space-y-3">
              {dossier.discussion_topics.map((topic, index) => (
                <div key={index} className="bg-muted rounded-lg p-3">
                  <p className="font-medium text-sm">{topic.topic}</p>
                  <p className="text-xs text-muted-foreground mt-1">{topic.context}</p>
                  {topic.suggested_approach && (
                    <p className="text-xs text-primary mt-2">
                      Approach: {topic.suggested_approach}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Risks & Opportunities */}
      <div className="grid grid-cols-2 gap-4">
        {/* Potential Risks */}
        {dossier.potential_risks.length > 0 && (
          <Card className="border-accent/20 bg-accent/10">
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm flex items-center gap-2 text-accent">
                <AlertTriangle className="h-4 w-4" />
                Risks
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <ul className="space-y-1">
                {dossier.potential_risks.map((risk, index) => (
                  <li key={index} className="text-xs text-foreground flex items-start gap-1">
                    <span className="text-accent mt-0.5">-</span>
                    <span>{risk}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        {/* Opportunities */}
        {dossier.opportunities.length > 0 && (
          <Card className="border-green-500/20 bg-green-500/10">
            <CardHeader className="py-3 px-4">
              <CardTitle className="text-sm flex items-center gap-2 text-green-600 dark:text-green-400">
                <Lightbulb className="h-4 w-4" />
                Opportunities
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <ul className="space-y-1">
                {dossier.opportunities.map((opportunity, index) => (
                  <li key={index} className="text-xs text-foreground flex items-start gap-1">
                    <span className="text-green-600 dark:text-green-400 mt-0.5">+</span>
                    <span>{opportunity}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Preparation Checklist */}
      {dossier.preparation_checklist.length > 0 && (
        <Card>
          <CardHeader className="py-3 px-4">
            <CardTitle className="text-sm flex items-center gap-2">
              <CheckSquare className="h-4 w-4" />
              Preparation Checklist
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-4 pt-0">
            <ul className="space-y-2">
              {dossier.preparation_checklist.map((item, index) => (
                <li key={index} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
