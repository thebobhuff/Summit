'use client';

import { Mail, Calendar, ArrowDownLeft, ArrowUpRight, Clock } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface EmailInteraction {
  id: string;
  subject?: string | null;
  snippet?: string | null;
  direction: 'sent' | 'received';
  timestamp: string;
  is_read: boolean;
}

interface MeetingInteraction {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  location?: string | null;
  is_past: boolean;
}

interface InteractionHistoryProps {
  totalEmails: number;
  totalMeetings: number;
  relationshipScore: number;
  recentEmails: EmailInteraction[];
  recentMeetings: MeetingInteraction[];
  onEmailClick?: (emailId: string) => void;
}

export function InteractionHistory({
  totalEmails,
  totalMeetings,
  relationshipScore,
  recentEmails,
  recentMeetings,
  onEmailClick,
}: InteractionHistoryProps) {
  const getScoreColor = (score: number) => {
    if (score >= 70) return 'text-green-600 bg-green-100';
    if (score >= 40) return 'text-yellow-600 bg-yellow-100';
    return 'text-gray-600 bg-gray-100';
  };

  return (
    <div className="space-y-3">
      {/* Relationship score */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-600">Relationship Strength</span>
        <div className={`px-2 py-0.5 rounded text-sm font-medium ${getScoreColor(relationshipScore)}`}>
          {relationshipScore}/100
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-100 rounded-full h-2">
        <div
          className={`h-2 rounded-full transition-all ${
            relationshipScore >= 70 ? 'bg-green-500' : relationshipScore >= 40 ? 'bg-yellow-500' : 'bg-gray-400'
          }`}
          style={{ width: `${relationshipScore}%` }}
        />
      </div>

      {/* Tabs for emails and meetings */}
      <Tabs defaultValue="emails" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="emails" className="text-xs">
            <Mail className="h-3 w-3 mr-1" />
            Emails ({totalEmails})
          </TabsTrigger>
          <TabsTrigger value="meetings" className="text-xs">
            <Calendar className="h-3 w-3 mr-1" />
            Meetings ({totalMeetings})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="emails" className="mt-2">
          <ScrollArea className="h-48">
            {recentEmails.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No recent emails</p>
            ) : (
              <div className="space-y-2">
                {recentEmails.map((email) => (
                  <div
                    key={email.id}
                    className={`p-2 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors ${
                      !email.is_read ? 'bg-blue-50/50' : ''
                    }`}
                    onClick={() => onEmailClick?.(email.id)}
                  >
                    <div className="flex items-start gap-2">
                      <div className={`mt-0.5 ${email.direction === 'received' ? 'text-blue-500' : 'text-green-500'}`}>
                        {email.direction === 'received' ? (
                          <ArrowDownLeft className="h-3 w-3" />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-sm truncate ${!email.is_read ? 'font-medium' : ''}`}>
                          {email.subject || '(no subject)'}
                        </p>
                        {email.snippet && (
                          <p className="text-xs text-gray-500 truncate">{email.snippet}</p>
                        )}
                        <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                          <Clock className="h-2.5 w-2.5" />
                          {formatDistanceToNow(new Date(email.timestamp), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>

        <TabsContent value="meetings" className="mt-2">
          <ScrollArea className="h-48">
            {recentMeetings.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">No meetings found</p>
            ) : (
              <div className="space-y-2">
                {recentMeetings.map((meeting) => (
                  <div
                    key={meeting.id}
                    className={`p-2 rounded-lg ${meeting.is_past ? 'bg-gray-50' : 'bg-orange-50/50 border border-orange-100'}`}
                  >
                    <p className="text-sm font-medium truncate">{meeting.title}</p>
                    <p className="text-xs text-gray-600">
                      {format(new Date(meeting.start_time), 'MMM d, yyyy h:mm a')}
                    </p>
                    {meeting.location && (
                      <p className="text-xs text-gray-500 truncate">{meeting.location}</p>
                    )}
                    {!meeting.is_past && (
                      <span className="text-xs text-orange-600 font-medium">Upcoming</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>
        </TabsContent>
      </Tabs>
    </div>
  );
}
