/**
 * Session Storage Service
 *
 * Coordinates session data storage across cookies and localStorage
 * with proper fallback handling.
 */

import {
  STORAGE_KEYS,
  type SessionIndicator,
  type SessionPersistenceMode,
  type DraftPreservationState,
  type DraftBackup,
  SESSION_DURATION_DAYS,
} from './types';
import {
  setSessionIndicatorCookie,
  getSessionIndicatorCookie,
  clearSessionIndicatorCookie,
  setRememberMeCookie,
  getRememberMeCookie,
  areCookiesEnabled,
  clearAllSessionCookies,
} from './cookies';
import { StorageUnavailableError, StorageQuotaError } from './errors';

// ============================================================================
// Storage Availability Detection
// ============================================================================

/**
 * Check if localStorage is available
 */
export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const testKey = '__summit_storage_test__';
    localStorage.setItem(testKey, 'test');
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Check if sessionStorage is available
 */
export function isSessionStorageAvailable(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const testKey = '__summit_storage_test__';
    sessionStorage.setItem(testKey, 'test');
    sessionStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Get storage availability status
 */
export function getStorageStatus(): {
  cookies: boolean;
  localStorage: boolean;
  sessionStorage: boolean;
} {
  return {
    cookies: areCookiesEnabled(),
    localStorage: isLocalStorageAvailable(),
    sessionStorage: isSessionStorageAvailable(),
  };
}

// ============================================================================
// Session Indicator Management
// ============================================================================

/**
 * Set session indicator in both localStorage and cookie
 */
export function setSessionIndicator(
  userId: string,
  persistenceMode: SessionPersistenceMode
): void {
  const indicator: SessionIndicator = {
    hasSession: true,
    userId,
    updatedAt: Date.now(),
    persistenceMode,
  };

  // Store in cookie for quick checks
  setSessionIndicatorCookie(userId, persistenceMode);

  // Store in localStorage for redundancy
  if (isLocalStorageAvailable()) {
    try {
      localStorage.setItem(STORAGE_KEYS.SESSION_INDICATOR, JSON.stringify(indicator));
    } catch (error) {
      console.warn('Failed to store session indicator in localStorage:', error);
    }
  }
}

/**
 * Get session indicator from storage
 * Checks cookie first, falls back to localStorage
 */
export function getSessionIndicator(): SessionIndicator | null {
  // Try cookie first
  const cookieIndicator = getSessionIndicatorCookie();
  if (cookieIndicator) {
    return {
      hasSession: true,
      userId: cookieIndicator.userId,
      updatedAt: cookieIndicator.timestamp,
      persistenceMode: cookieIndicator.mode,
    };
  }

  // Fall back to localStorage
  if (isLocalStorageAvailable()) {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SESSION_INDICATOR);
      if (stored) {
        return JSON.parse(stored) as SessionIndicator;
      }
    } catch {
      // Invalid data, return null
    }
  }

  return null;
}

/**
 * Clear session indicator from all storage
 */
export function clearSessionIndicator(): void {
  clearSessionIndicatorCookie();

  if (isLocalStorageAvailable()) {
    try {
      localStorage.removeItem(STORAGE_KEYS.SESSION_INDICATOR);
    } catch {
      // Ignore errors
    }
  }
}

/**
 * Check if there's a session indicator (quick check)
 */
export function hasSessionIndicator(): boolean {
  return getSessionIndicator() !== null;
}

// ============================================================================
// Remember Me Preference
// ============================================================================

/**
 * Set "Remember Me" preference
 */
export function setRememberMe(rememberMe: boolean): void {
  setRememberMeCookie(rememberMe);

  if (isLocalStorageAvailable()) {
    try {
      localStorage.setItem(STORAGE_KEYS.REMEMBER_ME, rememberMe ? 'true' : 'false');
    } catch {
      // Cookie should be sufficient
    }
  }
}

/**
 * Get "Remember Me" preference
 */
export function getRememberMe(): boolean {
  // Try cookie first
  const cookieValue = getRememberMeCookie();

  // localStorage as backup verification
  if (isLocalStorageAvailable()) {
    try {
      const storedValue = localStorage.getItem(STORAGE_KEYS.REMEMBER_ME);
      if (storedValue !== null) {
        return storedValue === 'true';
      }
    } catch {
      // Use cookie value
    }
  }

  return cookieValue;
}

// ============================================================================
// Session ID Management
// ============================================================================

/**
 * Generate a new session ID
 */
function generateSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
}

/**
 * Get or create session ID
 */
export function getOrCreateSessionId(): string {
  if (isSessionStorageAvailable()) {
    try {
      let sessionId = sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
      if (!sessionId) {
        sessionId = generateSessionId();
        sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, sessionId);
      }
      return sessionId;
    } catch {
      // Fall through to generate new ID
    }
  }

  return generateSessionId();
}

/**
 * Clear session ID
 */
export function clearSessionId(): void {
  if (isSessionStorageAvailable()) {
    try {
      sessionStorage.removeItem(STORAGE_KEYS.SESSION_ID);
    } catch {
      // Ignore errors
    }
  }
}

// ============================================================================
// Draft Preservation
// ============================================================================

/**
 * Get draft preservation state from localStorage
 */
export function getDraftState(): DraftPreservationState | null {
  if (!isLocalStorageAvailable()) return null;

  try {
    const stored = localStorage.getItem(STORAGE_KEYS.DRAFT_BACKUP);
    if (stored) {
      return JSON.parse(stored) as DraftPreservationState;
    }
  } catch {
    // Invalid data
  }

  return null;
}

/**
 * Save draft to localStorage
 */
export function saveDraft(draft: DraftBackup): void {
  if (!isLocalStorageAvailable()) {
    throw new StorageUnavailableError('localStorage');
  }

  try {
    const state = getDraftState() || { drafts: [], lastUpdatedAt: Date.now() };

    // Update or add draft
    const existingIndex = state.drafts.findIndex((d) => d.id === draft.id);
    if (existingIndex >= 0) {
      state.drafts[existingIndex] = draft;
    } else {
      state.drafts.push(draft);
    }

    state.lastUpdatedAt = Date.now();
    localStorage.setItem(STORAGE_KEYS.DRAFT_BACKUP, JSON.stringify(state));
  } catch (error) {
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      throw new StorageQuotaError(error);
    }
    throw error;
  }
}

/**
 * Remove a draft from localStorage
 */
export function removeDraft(draftId: string): void {
  if (!isLocalStorageAvailable()) return;

  try {
    const state = getDraftState();
    if (state) {
      state.drafts = state.drafts.filter((d) => d.id !== draftId);
      state.lastUpdatedAt = Date.now();
      localStorage.setItem(STORAGE_KEYS.DRAFT_BACKUP, JSON.stringify(state));
    }
  } catch {
    // Ignore errors
  }
}

/**
 * Get all preserved drafts
 */
export function getAllDrafts(): DraftBackup[] {
  const state = getDraftState();
  return state?.drafts || [];
}

/**
 * Clear all preserved drafts
 */
export function clearAllDrafts(): void {
  if (isLocalStorageAvailable()) {
    try {
      localStorage.removeItem(STORAGE_KEYS.DRAFT_BACKUP);
    } catch {
      // Ignore errors
    }
  }
}

// ============================================================================
// Session Cleanup
// ============================================================================

/**
 * Clear all session-related storage (for sign-out)
 */
export function clearAllSessionStorage(): void {
  // Clear cookies
  clearAllSessionCookies();

  // Clear localStorage items
  if (isLocalStorageAvailable()) {
    try {
      localStorage.removeItem(STORAGE_KEYS.SESSION_INDICATOR);
      localStorage.removeItem(STORAGE_KEYS.LAST_ACTIVITY);
      // Note: Keep REMEMBER_ME as it's a user preference
      // Note: Keep DRAFT_BACKUP for recovery after sign-out/re-sign-in
    } catch {
      // Ignore errors
    }
  }

  // Clear sessionStorage
  clearSessionId();
}

/**
 * Clear everything including drafts (complete cleanup)
 */
export function clearAllStorage(): void {
  clearAllSessionStorage();
  clearAllDrafts();

  if (isLocalStorageAvailable()) {
    try {
      localStorage.removeItem(STORAGE_KEYS.REMEMBER_ME);
    } catch {
      // Ignore errors
    }
  }
}

// ============================================================================
// Storage with Fallback
// ============================================================================

/**
 * Safe storage set with fallback handling
 */
export function safeStorageSet(key: string, value: string, useSession: boolean = false): boolean {
  const storage = useSession
    ? (isSessionStorageAvailable() ? sessionStorage : null)
    : (isLocalStorageAvailable() ? localStorage : null);

  if (!storage) return false;

  try {
    storage.setItem(key, value);
    return true;
  } catch (error) {
    console.warn(`Failed to set ${key} in storage:`, error);
    return false;
  }
}

/**
 * Safe storage get with fallback handling
 */
export function safeStorageGet(key: string, useSession: boolean = false): string | null {
  const storage = useSession
    ? (isSessionStorageAvailable() ? sessionStorage : null)
    : (isLocalStorageAvailable() ? localStorage : null);

  if (!storage) return null;

  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

/**
 * Safe storage remove
 */
export function safeStorageRemove(key: string, useSession: boolean = false): void {
  const storage = useSession
    ? (isSessionStorageAvailable() ? sessionStorage : null)
    : (isLocalStorageAvailable() ? localStorage : null);

  if (!storage) return;

  try {
    storage.removeItem(key);
  } catch {
    // Ignore errors
  }
}
