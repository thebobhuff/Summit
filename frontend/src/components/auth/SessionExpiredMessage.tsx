'use client';

/**
 * SessionExpiredMessage Component
 *
 * Displays a friendly message when the user's session has expired,
 * prompting them to sign in again.
 */

import { Card, CardContent } from '@/components/ui/card';

interface SessionExpiredMessageProps {
  /** Custom message to display (optional) */
  message?: string;
  /** Additional CSS classes */
  className?: string;
}

export function SessionExpiredMessage({
  message = 'Your session has expired. Please sign in again to continue.',
  className = '',
}: SessionExpiredMessageProps) {
  return (
    <Card className={`border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20 ${className}`}>
      <CardContent className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-800">
          <svg
            className="h-5 w-5 text-amber-600 dark:text-amber-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </div>
        <div className="flex-1">
          <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
            Session Expired
          </p>
          <p className="text-sm text-amber-600 dark:text-amber-400">
            {message}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Inline version for tighter spaces
 */
export function SessionExpiredBanner({
  message = 'Your session has expired. Please sign in again.',
  className = '',
}: SessionExpiredMessageProps) {
  return (
    <div
      className={`flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-900/20 px-4 py-3 text-sm text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 ${className}`}
    >
      <svg
        className="h-4 w-4 shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span>{message}</span>
    </div>
  );
}

export default SessionExpiredMessage;
