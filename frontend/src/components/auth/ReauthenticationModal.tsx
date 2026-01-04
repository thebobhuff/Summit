'use client';

/**
 * ReauthenticationModal Component
 *
 * Modal that appears when session expires, allowing users to re-authenticate
 * without losing their work. Supports in-modal Google sign-in flow.
 */

import { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw, LogIn, Check, X } from 'lucide-react';
import { getDraftPreservationService, type DraftBackup } from '@/lib/session/DraftPreservationService';

// ============================================================================
// Types
// ============================================================================

interface ReauthenticationModalProps {
  /** Whether the modal is open */
  open: boolean;
  /** Callback when modal closes */
  onOpenChange: (open: boolean) => void;
  /** Callback to initiate re-authentication */
  onReauthenticate: () => void;
  /** Callback when user chooses to sign out */
  onSignOut: () => void;
  /** Optional callback after successful re-auth */
  onSuccess?: (recoveredDrafts: DraftBackup[]) => void;
  /** Whether re-authentication is in progress */
  isAuthenticating?: boolean;
  /** Optional custom message */
  message?: string;
}

interface DraftNotificationProps {
  /** Number of preserved drafts */
  draftCount: number;
  /** Types of drafts */
  draftTypes: string[];
}

// ============================================================================
// Sub-Components
// ============================================================================

/**
 * Shows notification about preserved drafts
 */
function DraftNotification({ draftCount, draftTypes }: DraftNotificationProps) {
  if (draftCount === 0) return null;

  const typeText = draftTypes.length === 1
    ? draftTypes[0]
    : `${draftTypes.slice(0, -1).join(', ')} and ${draftTypes[draftTypes.length - 1]}`;

  return (
    <div className="mt-4 rounded-lg bg-blue-50 dark:bg-blue-900/20 p-4 text-sm">
      <div className="flex items-start gap-3">
        <Check className="h-5 w-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium text-blue-900 dark:text-blue-100">
            Your work has been saved
          </p>
          <p className="text-blue-700 dark:text-blue-300 mt-1">
            {draftCount} unsaved {typeText} {draftCount === 1 ? 'draft has' : 'drafts have'} been
            preserved. Sign in again to continue where you left off.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Recovery success notification
 */
export function DraftRecoveryNotification({
  drafts,
  onDismiss,
}: {
  drafts: DraftBackup[];
  onDismiss: () => void;
}) {
  if (drafts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 max-w-sm rounded-lg bg-green-50 dark:bg-green-900/20 p-4 shadow-lg border border-green-200 dark:border-green-800">
      <div className="flex items-start gap-3">
        <Check className="h-5 w-5 text-green-600 dark:text-green-400 flex-shrink-0 mt-0.5" />
        <div className="flex-1">
          <p className="font-medium text-green-900 dark:text-green-100">
            Work recovered!
          </p>
          <p className="text-sm text-green-700 dark:text-green-300 mt-1">
            {drafts.length} {drafts.length === 1 ? 'draft has' : 'drafts have'} been restored.
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="text-green-500 hover:text-green-700 dark:hover:text-green-300"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function ReauthenticationModal({
  open,
  onOpenChange,
  onReauthenticate,
  onSignOut,
  onSuccess,
  isAuthenticating = false,
  message,
}: ReauthenticationModalProps) {
  const [drafts, setDrafts] = useState<DraftBackup[]>([]);

  // Check for preserved drafts when modal opens
  useEffect(() => {
    if (open) {
      const service = getDraftPreservationService();
      const preservedDrafts = service.getDrafts();
      setDrafts(preservedDrafts);
    }
  }, [open]);

  // Get unique draft types
  const draftTypes = [...new Set(drafts.map((d) => d.type))];

  const handleReauthenticate = useCallback(() => {
    onReauthenticate();
  }, [onReauthenticate]);

  const handleSignOut = useCallback(() => {
    onSignOut();
    onOpenChange(false);
  }, [onSignOut, onOpenChange]);

  const defaultMessage = 'Your session has expired. Please sign in again to continue.';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/30 mb-4">
            <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
          </div>
          <DialogTitle className="text-center">Session Expired</DialogTitle>
          <DialogDescription className="text-center">
            {message || defaultMessage}
          </DialogDescription>
        </DialogHeader>

        {/* Draft notification */}
        <DraftNotification draftCount={drafts.length} draftTypes={draftTypes} />

        <DialogFooter className="flex flex-col gap-2 sm:flex-col">
          <Button
            className="w-full"
            onClick={handleReauthenticate}
            disabled={isAuthenticating}
          >
            {isAuthenticating ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Signing in...
              </>
            ) : (
              <>
                <LogIn className="mr-2 h-4 w-4" />
                Sign in with Google
              </>
            )}
          </Button>

          <Button
            variant="outline"
            className="w-full"
            onClick={handleSignOut}
            disabled={isAuthenticating}
          >
            Sign out instead
          </Button>

          {drafts.length > 0 && (
            <p className="text-xs text-center text-muted-foreground mt-2">
              Your unsaved work will be available after signing in.
            </p>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ReauthenticationModal;
