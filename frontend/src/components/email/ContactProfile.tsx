'use client';

import { User, Building2, Mail, Calendar, Star, TrendingUp } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';

interface ContactProfileProps {
  email: string;
  name?: string | null;
  company?: string | null;
  role?: string | null;
  firstContact?: string | null;
  lastContact?: string | null;
  totalEmailsSent: number;
  totalEmailsReceived: number;
  interactionFrequency: string;
  isVip: boolean;
  commonSubjects: string[];
}

const frequencyColors: Record<string, string> = {
  frequent: 'bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800',
  regular: 'bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800',
  occasional: 'bg-yellow-100 text-yellow-700 border-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:border-yellow-800',
  rare: 'bg-muted text-muted-foreground border-border',
  unknown: 'bg-muted text-muted-foreground border-border',
};

export function ContactProfile({
  email,
  name,
  company,
  role,
  firstContact,
  lastContact,
  totalEmailsSent,
  totalEmailsReceived,
  interactionFrequency,
  isVip,
  commonSubjects,
}: ContactProfileProps) {
  const getInitials = (displayName: string | null | undefined, emailAddr: string) => {
    if (displayName) {
      return displayName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);
    }
    return emailAddr.charAt(0).toUpperCase();
  };

  const totalEmails = totalEmailsSent + totalEmailsReceived;

  return (
    <div className="space-y-4">
      {/* Header with avatar and name */}
      <div className="flex items-start gap-3">
        <Avatar className="h-12 w-12">
          <AvatarFallback className="bg-primary/10 text-primary">
            {getInitials(name, email)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-foreground truncate">
              {name || email.split('@')[0]}
            </h3>
            {isVip && (
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500 flex-shrink-0" />
            )}
          </div>
          <p className="text-sm text-muted-foreground truncate">{email}</p>
          {company && (
            <div className="flex items-center gap-1 mt-1 text-sm text-muted-foreground">
              <Building2 className="h-3 w-3" />
              <span>{company}</span>
              {role && <span className="text-muted-foreground/70">- {role}</span>}
            </div>
          )}
        </div>
      </div>

      {/* Interaction stats */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-muted/50 p-2 text-center">
          <div className="text-lg font-semibold text-foreground">{totalEmails}</div>
          <div className="text-xs text-muted-foreground">Total Emails</div>
        </div>
        <div className="rounded-lg bg-muted/50 p-2 text-center">
          <Badge variant="outline" className={frequencyColors[interactionFrequency]}>
            <TrendingUp className="h-3 w-3 mr-1" />
            {interactionFrequency}
          </Badge>
        </div>
      </div>

      {/* Email breakdown */}
      <div className="flex items-center justify-between text-sm">
        <div className="flex items-center gap-1 text-muted-foreground">
          <Mail className="h-3 w-3" />
          <span>Received: {totalEmailsReceived}</span>
        </div>
        <div className="flex items-center gap-1 text-muted-foreground">
          <Mail className="h-3 w-3" />
          <span>Sent: {totalEmailsSent}</span>
        </div>
      </div>

      {/* Contact dates */}
      {(firstContact || lastContact) && (
        <div className="space-y-1 text-xs text-muted-foreground">
          {firstContact && (
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              <span>First contact: {format(new Date(firstContact), 'MMM d, yyyy')}</span>
            </div>
          )}
          {lastContact && (
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3" />
              <span>Last contact: {format(new Date(lastContact), 'MMM d, yyyy')}</span>
            </div>
          )}
        </div>
      )}

      {/* Common subjects */}
      {commonSubjects.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground mb-1">Common topics:</p>
          <div className="flex flex-wrap gap-1">
            {commonSubjects.slice(0, 4).map((subject, i) => (
              <Badge key={i} variant="secondary" className="text-xs">
                {subject}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
