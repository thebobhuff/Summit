'use client';

import { Loader2, ChevronRight, ChevronLeft, User, History, FileText, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ContactProfile } from './ContactProfile';
import { InteractionHistory } from './InteractionHistory';
import { RelatedDocuments } from './RelatedDocuments';
import { format } from 'date-fns';

interface ContactData {
  email: string;
  name?: string | null;
  company?: string | null;
  role?: string | null;
  first_contact?: string | null;
  last_contact?: string | null;
  total_emails_sent: number;
  total_emails_received: number;
  interaction_frequency: string;
  is_vip: boolean;
  common_subjects: string[];
}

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

interface InteractionHistoryData {
  total_emails: number;
  total_meetings: number;
  relationship_score: number;
  recent_emails: EmailInteraction[];
  recent_meetings: MeetingInteraction[];
}

interface UpcomingMeeting {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  location?: string | null;
}

interface RelatedDocument {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string | null;
  matched_keyword?: string | null;
}

interface EmailContextSidebarProps {
  isOpen: boolean;
  isLoading: boolean;
  contact?: ContactData | null;
  interactionHistory?: InteractionHistoryData | null;
  upcomingMeetings?: UpcomingMeeting[];
  relatedDocuments?: RelatedDocument[];
  onToggle: () => void;
  onEmailClick?: (emailId: string) => void;
}

export function EmailContextSidebar({
  isOpen,
  isLoading,
  contact,
  interactionHistory,
  upcomingMeetings = [],
  relatedDocuments = [],
  onToggle,
  onEmailClick,
}: EmailContextSidebarProps) {
  if (!isOpen) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={onToggle}
        className="fixed right-0 top-1/2 -translate-y-1/2 rounded-l-lg rounded-r-none border border-r-0 bg-white shadow-md hover:bg-gray-50"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <div className="w-80 border-l bg-white flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b">
        <h2 className="font-semibold text-gray-900">Context</h2>
        <Button variant="ghost" size="sm" onClick={onToggle}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
          </div>
        ) : (
          <div className="p-4 space-y-4">
            {/* Contact Profile Section */}
            {contact && (
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Contact
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0">
                  <ContactProfile
                    email={contact.email}
                    name={contact.name}
                    company={contact.company}
                    role={contact.role}
                    firstContact={contact.first_contact}
                    lastContact={contact.last_contact}
                    totalEmailsSent={contact.total_emails_sent}
                    totalEmailsReceived={contact.total_emails_received}
                    interactionFrequency={contact.interaction_frequency}
                    isVip={contact.is_vip}
                    commonSubjects={contact.common_subjects}
                  />
                </CardContent>
              </Card>
            )}

            {/* Upcoming Meetings */}
            {upcomingMeetings.length > 0 && (
              <Card className="border-orange-200 bg-orange-50/30">
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2 text-orange-800">
                    <Calendar className="h-4 w-4" />
                    Upcoming with this contact
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0">
                  <div className="space-y-2">
                    {upcomingMeetings.map((meeting) => (
                      <div key={meeting.id} className="text-sm">
                        <p className="font-medium truncate">{meeting.title}</p>
                        <p className="text-xs text-gray-600">
                          {format(new Date(meeting.start_time), 'MMM d, h:mm a')}
                        </p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Interaction History Section */}
            {interactionHistory && (
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <History className="h-4 w-4" />
                    History
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 pt-0">
                  <InteractionHistory
                    totalEmails={interactionHistory.total_emails}
                    totalMeetings={interactionHistory.total_meetings}
                    relationshipScore={interactionHistory.relationship_score}
                    recentEmails={interactionHistory.recent_emails}
                    recentMeetings={interactionHistory.recent_meetings}
                    onEmailClick={onEmailClick}
                  />
                </CardContent>
              </Card>
            )}

            {/* Related Documents Section */}
            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Related Files
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 pt-0">
                <RelatedDocuments documents={relatedDocuments} />
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
