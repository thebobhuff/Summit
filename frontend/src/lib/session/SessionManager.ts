/**
 * SessionManager Class
 *
 * Central manager for session state, token storage, and session lifecycle.
 * Coordinates with Supabase Auth while adding enhanced persistence features.
 */

import { Session, User } from '@supabase/supabase-js';
import {
  type SessionManagerConfig,
  type SessionMetadata,
  type SessionHealth,
  type SessionStatus,
  type SessionPersistenceMode,
  DEFAULT_SESSION_CONFIG,
  TOKEN_REFRESH_BUFFER_SECONDS,
  CLOCK_SKEW_TOLERANCE_SECONDS,
} from './types';
import {
  setSessionIndicator,
  getSessionIndicator,
  clearSessionIndicator,
  setRememberMe,
  getRememberMe,
  getOrCreateSessionId,
  clearAllSessionStorage,
  getStorageStatus,
} from './storage';
import {
  broadcastSignOut,
  broadcastSignIn,
  broadcastSessionExpired,
  getAuthBroadcast,
  cleanupBroadcasts,
} from './broadcast';
import {
  SessionError,
  CookiesDisabledError,
  NoSessionError,
  TokenExpiredError,
} from './errors';

// ============================================================================
// SessionManager Class
// ============================================================================

/**
 * Manages session state, persistence, and lifecycle
 */
export class SessionManager {
  private config: SessionManagerConfig;
  private currentSession: Session | null = null;
  private currentUser: User | null = null;
  private sessionMetadata: SessionMetadata | null = null;
  private status: SessionStatus = 'none';
  private statusListeners: Set<(status: SessionStatus) => void> = new Set();
  private cleanupFunctions: Array<() => void> = [];

  constructor(config: Partial<SessionManagerConfig> = {}) {
    this.config = { ...DEFAULT_SESSION_CONFIG, ...config };
    this.log('SessionManager initialized', { config: this.config });
  }

  // ==========================================================================
  // Initialization
  // ==========================================================================

  /**
   * Initialize the session manager
   * Should be called once when the app starts
   */
  async initialize(): Promise<void> {
    this.log('Initializing session manager');

    // Check storage availability
    const storageStatus = getStorageStatus();
    if (!storageStatus.cookies) {
      throw new CookiesDisabledError();
    }

    // Set up cross-tab sync if enabled
    if (this.config.enableTabSync) {
      this.setupTabSync();
    }

    // Check for existing session indicator
    const indicator = getSessionIndicator();
    if (indicator?.hasSession) {
      this.log('Found session indicator', { userId: indicator.userId });
      this.config.persistenceMode = indicator.persistenceMode;
    }
  }

  /**
   * Set up cross-tab synchronization
   */
  private setupTabSync(): void {
    const authBroadcast = getAuthBroadcast();

    // Handle sign-out from other tabs
    const unsubSignOut = authBroadcast.subscribeToType('SIGN_OUT', (message) => {
      this.log('Received sign-out broadcast', message.payload);
      this.handleRemoteSignOut();
    });

    // Handle sign-in from other tabs
    const unsubSignIn = authBroadcast.subscribeToType('SIGN_IN', (message) => {
      this.log('Received sign-in broadcast', message.payload);
      // Could trigger a session refresh here if needed
    });

    // Handle session expired from other tabs
    const unsubExpired = authBroadcast.subscribeToType('SESSION_EXPIRED', () => {
      this.log('Received session expired broadcast');
      this.handleRemoteSignOut();
    });

    this.cleanupFunctions.push(unsubSignOut, unsubSignIn, unsubExpired);
  }

  // ==========================================================================
  // Session State Management
  // ==========================================================================

  /**
   * Update session state from Supabase
   */
  updateSession(session: Session | null, user: User | null): void {
    const previousStatus = this.status;
    this.currentSession = session;
    this.currentUser = user;

    if (session && user) {
      this.status = 'active';
      this.updateSessionMetadata(session, user);

      // Store session indicator
      setSessionIndicator(user.id, this.config.persistenceMode);

      // Broadcast sign-in if this is a new session
      if (previousStatus === 'none') {
        broadcastSignIn(user.id);
      }
    } else {
      this.status = 'none';
      this.sessionMetadata = null;
    }

    this.notifyStatusListeners();
  }

  /**
   * Update session metadata
   */
  private updateSessionMetadata(session: Session, user: User): void {
    const expiresAt = session.expires_at
      ? session.expires_at * 1000 // Convert to ms
      : Date.now() + 3600 * 1000; // Default 1 hour

    this.sessionMetadata = {
      sessionId: getOrCreateSessionId(),
      userId: user.id,
      createdAt: this.sessionMetadata?.createdAt || Date.now(),
      lastRefreshedAt: Date.now(),
      expiresAt,
      persistenceMode: this.config.persistenceMode,
    };
  }

  /**
   * Get current session
   */
  getSession(): Session | null {
    return this.currentSession;
  }

  /**
   * Get current user
   */
  getUser(): User | null {
    return this.currentUser;
  }

  /**
   * Get session metadata
   */
  getMetadata(): SessionMetadata | null {
    return this.sessionMetadata;
  }

  /**
   * Get current session status
   */
  getStatus(): SessionStatus {
    return this.status;
  }

  /**
   * Check if there's an active session
   */
  isAuthenticated(): boolean {
    return this.status === 'active' && this.currentSession !== null;
  }

  // ==========================================================================
  // Session Health
  // ==========================================================================

  /**
   * Get comprehensive session health check
   */
  getSessionHealth(): SessionHealth {
    if (!this.currentSession || !this.sessionMetadata) {
      return {
        status: 'none',
        isValid: false,
        expiresIn: null,
        needsRefresh: false,
        error: null,
      };
    }

    const now = Date.now();
    const expiresAt = this.sessionMetadata.expiresAt;
    const expiresIn = expiresAt - now;

    // Account for clock skew
    const adjustedExpiresIn = expiresIn + CLOCK_SKEW_TOLERANCE_SECONDS * 1000;
    const isValid = adjustedExpiresIn > 0;

    // Check if refresh is needed soon
    const refreshThreshold = TOKEN_REFRESH_BUFFER_SECONDS * 1000;
    const needsRefresh = isValid && expiresIn < refreshThreshold;

    return {
      status: this.status,
      isValid,
      expiresIn: isValid ? expiresIn : 0,
      needsRefresh,
      error: isValid ? null : 'Session has expired',
    };
  }

  /**
   * Check if token needs refresh
   */
  needsRefresh(): boolean {
    return this.getSessionHealth().needsRefresh;
  }

  /**
   * Check if session is expired
   */
  isExpired(): boolean {
    const health = this.getSessionHealth();
    return !health.isValid && this.sessionMetadata !== null;
  }

  // ==========================================================================
  // Session Persistence
  // ==========================================================================

  /**
   * Set persistence mode
   */
  setPersistenceMode(mode: SessionPersistenceMode): void {
    this.config.persistenceMode = mode;
    setRememberMe(mode === 'persistent');

    if (this.currentUser) {
      setSessionIndicator(this.currentUser.id, mode);
    }

    this.log('Persistence mode updated', { mode });
  }

  /**
   * Get persistence mode
   */
  getPersistenceMode(): SessionPersistenceMode {
    return this.config.persistenceMode;
  }

  /**
   * Check if session should persist
   */
  shouldPersist(): boolean {
    return this.config.persistenceMode === 'persistent';
  }

  // ==========================================================================
  // Sign Out
  // ==========================================================================

  /**
   * Clear session state (for sign-out)
   */
  clearSession(reason: 'user_action' | 'session_expired' | 'token_revoked' = 'user_action'): void {
    this.log('Clearing session', { reason });

    const previousStatus = this.status;
    this.currentSession = null;
    this.currentUser = null;
    this.sessionMetadata = null;
    this.status = 'none';

    // Clear storage
    clearSessionIndicator();
    clearAllSessionStorage();

    // Broadcast to other tabs
    if (previousStatus === 'active') {
      broadcastSignOut(reason);
    }

    this.notifyStatusListeners();
  }

  /**
   * Handle sign-out triggered from another tab
   */
  private handleRemoteSignOut(): void {
    this.log('Handling remote sign-out');
    this.currentSession = null;
    this.currentUser = null;
    this.sessionMetadata = null;
    this.status = 'none';

    // Clear local storage but don't broadcast (already came from broadcast)
    clearSessionIndicator();
    clearAllSessionStorage();

    this.notifyStatusListeners();
  }

  // ==========================================================================
  // Status Listeners
  // ==========================================================================

  /**
   * Subscribe to status changes
   */
  onStatusChange(listener: (status: SessionStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  /**
   * Notify all status listeners
   */
  private notifyStatusListeners(): void {
    this.statusListeners.forEach((listener) => {
      try {
        listener(this.status);
      } catch (error) {
        console.error('Status listener error:', error);
      }
    });
  }

  // ==========================================================================
  // Token Refresh Status
  // ==========================================================================

  /**
   * Mark session as refreshing
   */
  setRefreshing(refreshing: boolean): void {
    if (refreshing) {
      this.status = 'refreshing';
    } else if (this.currentSession) {
      this.status = 'active';
    }
    this.notifyStatusListeners();
  }

  /**
   * Mark session as having an error
   */
  setError(error: SessionError | null): void {
    if (error) {
      this.status = 'error';
    } else if (this.currentSession) {
      this.status = 'active';
    }
    this.notifyStatusListeners();
  }

  /**
   * Handle session expiration
   */
  handleExpiration(): void {
    this.log('Session expired');
    this.status = 'expired';
    broadcastSessionExpired();
    this.notifyStatusListeners();
  }

  // ==========================================================================
  // Cleanup
  // ==========================================================================

  /**
   * Clean up resources
   */
  destroy(): void {
    this.log('Destroying session manager');

    // Run all cleanup functions
    this.cleanupFunctions.forEach((fn) => fn());
    this.cleanupFunctions = [];

    // Clear listeners
    this.statusListeners.clear();

    // Clean up broadcasts
    cleanupBroadcasts();
  }

  // ==========================================================================
  // Debug Logging
  // ==========================================================================

  /**
   * Log debug message if enabled
   */
  private log(message: string, data?: unknown): void {
    if (this.config.enableDebugLogging) {
      console.log(`[SessionManager] ${message}`, data || '');
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let sessionManagerInstance: SessionManager | null = null;

/**
 * Get the session manager singleton
 */
export function getSessionManager(config?: Partial<SessionManagerConfig>): SessionManager {
  if (!sessionManagerInstance) {
    sessionManagerInstance = new SessionManager(config);
  }
  return sessionManagerInstance;
}

/**
 * Reset the session manager singleton (for testing)
 */
export function resetSessionManager(): void {
  sessionManagerInstance?.destroy();
  sessionManagerInstance = null;
}
