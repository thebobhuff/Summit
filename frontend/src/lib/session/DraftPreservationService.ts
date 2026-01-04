/**
 * DraftPreservationService
 *
 * Manages automatic preservation of unsaved work (drafts) during session
 * expiration and recovery after re-authentication.
 */

import {
  type DraftBackup,
  type DraftType,
  type DraftPreservationState,
  STORAGE_KEYS,
} from './types';

export type { DraftBackup };
import {
  saveDraft as storageSaveDraft,
  removeDraft as storageRemoveDraft,
  getAllDrafts,
  clearAllDrafts,
  getDraftState,
  isLocalStorageAvailable,
} from './storage';
import { StorageUnavailableError, StorageQuotaError } from './errors';

// ============================================================================
// Types
// ============================================================================

/** Options for preserving a draft */
export interface PreserveDraftOptions {
  /** Optional context data (e.g., threadId, recipientEmail) */
  context?: Record<string, unknown>;
  /** Whether to overwrite existing draft with same ID */
  overwrite?: boolean;
}

/** Draft recovery result */
export interface DraftRecoveryResult {
  /** Recovered drafts */
  drafts: DraftBackup[];
  /** Number of drafts recovered */
  count: number;
  /** Timestamp of last backup */
  lastBackupAt: number | null;
}

/** Draft listener callback */
type DraftListener = (drafts: DraftBackup[]) => void;

// ============================================================================
// DraftPreservationService Class
// ============================================================================

/**
 * Service for preserving unsaved work during session expiration
 * and recovering it after re-authentication.
 */
export class DraftPreservationService {
  private listeners: Set<DraftListener> = new Set();
  private autoSaveIntervals: Map<string, ReturnType<typeof setInterval>> = new Map();
  private enabled: boolean = true;

  constructor() {
    // Check if storage is available
    if (!isLocalStorageAvailable()) {
      console.warn('[DraftPreservationService] localStorage not available, drafts will not be persisted');
      this.enabled = false;
    }
  }

  // ==========================================================================
  // Draft Preservation
  // ==========================================================================

  /**
   * Preserve a draft to localStorage
   */
  preserveDraft(
    id: string,
    type: DraftType,
    content: unknown,
    options: PreserveDraftOptions = {}
  ): boolean {
    if (!this.enabled) {
      console.warn('[DraftPreservationService] Service disabled, draft not preserved');
      return false;
    }

    const { context, overwrite = true } = options;

    // Check if draft exists and overwrite is disabled
    if (!overwrite) {
      const existingDrafts = getAllDrafts();
      if (existingDrafts.some((d) => d.id === id)) {
        console.log('[DraftPreservationService] Draft already exists, skipping:', id);
        return false;
      }
    }

    const draft: DraftBackup = {
      id,
      type,
      content,
      backedUpAt: Date.now(),
      context,
    };

    try {
      storageSaveDraft(draft);
      console.log('[DraftPreservationService] Draft preserved:', id);
      this.notifyListeners();
      return true;
    } catch (error) {
      if (error instanceof StorageQuotaError) {
        console.error('[DraftPreservationService] Storage quota exceeded, attempting cleanup');
        this.cleanupOldDrafts();
        // Retry once after cleanup
        try {
          storageSaveDraft(draft);
          this.notifyListeners();
          return true;
        } catch {
          console.error('[DraftPreservationService] Failed to save draft after cleanup');
          return false;
        }
      }
      console.error('[DraftPreservationService] Failed to preserve draft:', error);
      return false;
    }
  }

  /**
   * Remove a preserved draft
   */
  removeDraft(id: string): void {
    if (!this.enabled) return;

    storageRemoveDraft(id);
    console.log('[DraftPreservationService] Draft removed:', id);
    this.notifyListeners();
  }

  /**
   * Get all preserved drafts
   */
  getDrafts(): DraftBackup[] {
    if (!this.enabled) return [];
    return getAllDrafts();
  }

  /**
   * Get drafts by type
   */
  getDraftsByType(type: DraftType): DraftBackup[] {
    return this.getDrafts().filter((d) => d.type === type);
  }

  /**
   * Get a specific draft by ID
   */
  getDraft(id: string): DraftBackup | null {
    return this.getDrafts().find((d) => d.id === id) || null;
  }

  /**
   * Check if there are any preserved drafts
   */
  hasDrafts(): boolean {
    return this.getDrafts().length > 0;
  }

  // ==========================================================================
  // Draft Recovery
  // ==========================================================================

  /**
   * Recover all preserved drafts
   */
  recoverDrafts(): DraftRecoveryResult {
    const drafts = this.getDrafts();
    const state = getDraftState();

    return {
      drafts,
      count: drafts.length,
      lastBackupAt: state?.lastUpdatedAt || null,
    };
  }

  /**
   * Recover drafts of a specific type
   */
  recoverDraftsByType(type: DraftType): DraftRecoveryResult {
    const drafts = this.getDraftsByType(type);
    const state = getDraftState();

    return {
      drafts,
      count: drafts.length,
      lastBackupAt: state?.lastUpdatedAt || null,
    };
  }

  /**
   * Clear all preserved drafts (after successful recovery)
   */
  clearAllDrafts(): void {
    if (!this.enabled) return;

    clearAllDrafts();
    console.log('[DraftPreservationService] All drafts cleared');
    this.notifyListeners();
  }

  // ==========================================================================
  // Auto-Save
  // ==========================================================================

  /**
   * Start auto-saving a draft at regular intervals
   */
  startAutoSave(
    id: string,
    type: DraftType,
    getContent: () => unknown,
    intervalMs: number = 30000,
    context?: Record<string, unknown>
  ): () => void {
    // Clear any existing auto-save for this ID
    this.stopAutoSave(id);

    const interval = setInterval(() => {
      const content = getContent();
      if (content !== null && content !== undefined) {
        this.preserveDraft(id, type, content, { context, overwrite: true });
      }
    }, intervalMs);

    this.autoSaveIntervals.set(id, interval);
    console.log('[DraftPreservationService] Auto-save started:', id);

    // Return cleanup function
    return () => this.stopAutoSave(id);
  }

  /**
   * Stop auto-saving a draft
   */
  stopAutoSave(id: string): void {
    const interval = this.autoSaveIntervals.get(id);
    if (interval) {
      clearInterval(interval);
      this.autoSaveIntervals.delete(id);
      console.log('[DraftPreservationService] Auto-save stopped:', id);
    }
  }

  /**
   * Stop all auto-saves
   */
  stopAllAutoSaves(): void {
    this.autoSaveIntervals.forEach((interval) => clearInterval(interval));
    this.autoSaveIntervals.clear();
    console.log('[DraftPreservationService] All auto-saves stopped');
  }

  // ==========================================================================
  // Session Expiration Handling
  // ==========================================================================

  /**
   * Called when session is about to expire or has expired
   * Triggers preservation of any registered auto-save drafts
   */
  handleSessionExpiration(): void {
    console.log('[DraftPreservationService] Handling session expiration, stopping auto-saves');
    // Auto-saves will stop, but preserved drafts remain in localStorage
    this.stopAllAutoSaves();
  }

  /**
   * Called after successful re-authentication
   * Returns any preserved drafts and optionally clears them
   */
  handleReauthentication(clearAfterRecovery: boolean = false): DraftRecoveryResult {
    console.log('[DraftPreservationService] Handling re-authentication');
    const result = this.recoverDrafts();

    if (clearAfterRecovery && result.count > 0) {
      this.clearAllDrafts();
    }

    return result;
  }

  // ==========================================================================
  // Listeners
  // ==========================================================================

  /**
   * Subscribe to draft changes
   */
  onDraftsChange(listener: DraftListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /**
   * Notify all listeners of draft changes
   */
  private notifyListeners(): void {
    const drafts = this.getDrafts();
    this.listeners.forEach((listener) => {
      try {
        listener(drafts);
      } catch (error) {
        console.error('[DraftPreservationService] Listener error:', error);
      }
    });
  }

  // ==========================================================================
  // Cleanup
  // ==========================================================================

  /**
   * Clean up old drafts (older than specified age)
   */
  cleanupOldDrafts(maxAgeMs: number = 7 * 24 * 60 * 60 * 1000): number {
    const drafts = this.getDrafts();
    const now = Date.now();
    let removed = 0;

    drafts.forEach((draft) => {
      if (now - draft.backedUpAt > maxAgeMs) {
        this.removeDraft(draft.id);
        removed++;
      }
    });

    if (removed > 0) {
      console.log(`[DraftPreservationService] Cleaned up ${removed} old drafts`);
    }

    return removed;
  }

  /**
   * Destroy the service and clean up resources
   */
  destroy(): void {
    this.stopAllAutoSaves();
    this.listeners.clear();
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let draftPreservationServiceInstance: DraftPreservationService | null = null;

/**
 * Get the draft preservation service singleton
 */
export function getDraftPreservationService(): DraftPreservationService {
  if (!draftPreservationServiceInstance) {
    draftPreservationServiceInstance = new DraftPreservationService();
  }
  return draftPreservationServiceInstance;
}

/**
 * Reset the draft preservation service singleton (for testing)
 */
export function resetDraftPreservationService(): void {
  draftPreservationServiceInstance?.destroy();
  draftPreservationServiceInstance = null;
}
