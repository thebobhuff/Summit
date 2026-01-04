/**
 * TokenRefreshManager
 *
 * Handles proactive token refresh with request queuing,
 * exponential backoff, and cross-tab coordination.
 */

import { Session } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import {
  TOKEN_REFRESH_BUFFER_SECONDS,
  CLOCK_SKEW_TOLERANCE_SECONDS,
  MAX_REFRESH_RETRIES,
  RETRY_BASE_DELAY_MS,
  type RefreshResult,
  type RefreshStatus,
} from './types';
import {
  TokenRefreshError,
  TokenExpiredError,
  NetworkError,
} from './errors';
import {
  broadcastTokenRefreshed,
  broadcastTokenRefreshStarted,
  getTokenBroadcast,
} from './broadcast';

// ============================================================================
// Types
// ============================================================================

type RefreshCallback = (session: Session | null) => void;

interface QueuedRequest {
  resolve: (session: Session | null) => void;
  reject: (error: Error) => void;
}

// ============================================================================
// TokenRefreshManager Class
// ============================================================================

/**
 * Manages token refresh operations with queuing and retry logic
 */
export class TokenRefreshManager {
  private status: RefreshStatus = 'idle';
  private refreshPromise: Promise<Session | null> | null = null;
  private requestQueue: QueuedRequest[] = [];
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private currentSession: Session | null = null;
  private onRefreshCallback: RefreshCallback | null = null;
  private isLeaderTab: boolean = false;
  private cleanupFunctions: Array<() => void> = [];
  private enableDebugLogging: boolean;

  constructor(enableDebugLogging: boolean = process.env.NODE_ENV === 'development') {
    this.enableDebugLogging = enableDebugLogging;
    this.setupTabCoordination();
  }

  // ==========================================================================
  // Initialization
  // ==========================================================================

  /**
   * Set up cross-tab coordination for token refresh
   */
  private setupTabCoordination(): void {
    const tokenBroadcast = getTokenBroadcast();

    // Listen for refresh started by another tab
    const unsubRefreshStarted = tokenBroadcast.subscribeToType(
      'TOKEN_REFRESH_STARTED',
      () => {
        this.log('Another tab started token refresh');
        this.isLeaderTab = false;
      }
    );

    // Listen for token refreshed by another tab
    const unsubTokenRefreshed = tokenBroadcast.subscribeToType(
      'TOKEN_REFRESHED',
      (message) => {
        this.log('Token refreshed by another tab', message.payload);
        // Another tab refreshed the token, resolve any pending requests
        this.handleExternalRefresh();
      }
    );

    this.cleanupFunctions.push(unsubRefreshStarted, unsubTokenRefreshed);
  }

  /**
   * Handle token refresh from another tab
   */
  private async handleExternalRefresh(): Promise<void> {
    // Get the updated session from Supabase
    const supabase = getSupabaseClient();
    const { data: { session } } = await supabase.auth.getSession();

    if (session) {
      this.currentSession = session;
      this.status = 'success';

      // Resolve all queued requests
      this.resolveQueue(session);

      // Notify callback
      if (this.onRefreshCallback) {
        this.onRefreshCallback(session);
      }

      // Schedule next refresh
      this.scheduleRefresh(session);
    }
  }

  // ==========================================================================
  // Session Management
  // ==========================================================================

  /**
   * Set the current session
   */
  setSession(session: Session | null): void {
    this.currentSession = session;

    if (session) {
      // Schedule proactive refresh
      this.scheduleRefresh(session);
    } else {
      // Clear any scheduled refresh
      this.clearRefreshTimer();
    }
  }

  /**
   * Set callback for refresh events
   */
  onRefresh(callback: RefreshCallback): void {
    this.onRefreshCallback = callback;
  }

  /**
   * Get current refresh status
   */
  getStatus(): RefreshStatus {
    return this.status;
  }

  // ==========================================================================
  // Refresh Scheduling
  // ==========================================================================

  /**
   * Schedule proactive token refresh before expiry
   */
  private scheduleRefresh(session: Session): void {
    this.clearRefreshTimer();

    if (!session.expires_at) {
      this.log('No expiration time, skipping scheduled refresh');
      return;
    }

    const expiresAtMs = session.expires_at * 1000;
    const now = Date.now();
    const bufferMs = (TOKEN_REFRESH_BUFFER_SECONDS + CLOCK_SKEW_TOLERANCE_SECONDS) * 1000;
    const refreshIn = expiresAtMs - now - bufferMs;

    if (refreshIn <= 0) {
      // Token is already expired or about to expire, refresh now
      this.log('Token expired or expiring soon, refreshing immediately');
      this.refreshToken();
    } else {
      this.log(`Scheduling refresh in ${Math.round(refreshIn / 1000)}s`);
      this.refreshTimer = setTimeout(() => {
        this.refreshToken();
      }, refreshIn);
    }
  }

  /**
   * Clear any scheduled refresh
   */
  private clearRefreshTimer(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  // ==========================================================================
  // Token Refresh
  // ==========================================================================

  /**
   * Refresh the token (with queuing if refresh is already in progress)
   */
  async refreshToken(): Promise<Session | null> {
    // If refresh is already in progress, queue this request
    if (this.refreshPromise) {
      this.log('Refresh in progress, queuing request');
      return new Promise<Session | null>((resolve, reject) => {
        this.requestQueue.push({ resolve, reject });
      });
    }

    // Become the leader for this refresh
    this.isLeaderTab = true;
    broadcastTokenRefreshStarted();

    // Start the refresh
    this.refreshPromise = this.executeRefresh();

    try {
      const session = await this.refreshPromise;
      return session;
    } finally {
      this.refreshPromise = null;
    }
  }

  /**
   * Check if network is available
   */
  private isNetworkAvailable(): boolean {
    // Default to true if navigator.onLine is not supported
    return typeof navigator === 'undefined' || navigator.onLine;
  }

  /**
   * Set up a one-time listener to retry refresh when network comes back online
   */
  private setupOnlineRetry(): void {
    if (typeof window === 'undefined') return;

    const onlineHandler = () => {
      this.log('Network back online, retrying token refresh');
      window.removeEventListener('online', onlineHandler);
      this.refreshToken();
    };

    window.addEventListener('online', onlineHandler);

    // Also add to cleanup functions in case we're destroyed before coming online
    this.cleanupFunctions.push(() => {
      window.removeEventListener('online', onlineHandler);
    });
  }

  /**
   * Execute the actual token refresh with retry logic
   */
  private async executeRefresh(): Promise<Session | null> {
    this.status = 'pending';
    let lastError: Error | null = null;

    // Check network availability before attempting refresh
    if (!this.isNetworkAvailable()) {
      this.log('Network offline, deferring token refresh');
      // Set up listener to retry when back online
      this.setupOnlineRetry();
      return this.currentSession; // Return current session, don't throw
    }

    for (let attempt = 0; attempt < MAX_REFRESH_RETRIES; attempt++) {
      try {
        this.log(`Refresh attempt ${attempt + 1}/${MAX_REFRESH_RETRIES}`);

        const supabase = getSupabaseClient();
        const { data, error } = await supabase.auth.refreshSession();

        if (error) {
          throw new TokenRefreshError(
            error.message,
            attempt,
            false,
            error
          );
        }

        if (data.session) {
          this.log('Token refresh successful');
          this.status = 'success';
          this.currentSession = data.session;

          // Broadcast to other tabs
          if (this.isLeaderTab && data.session.user) {
            broadcastTokenRefreshed(
              data.session.expires_at ? data.session.expires_at * 1000 : Date.now() + 3600000,
              data.session.user.id
            );
          }

          // Resolve all queued requests
          this.resolveQueue(data.session);

          // Notify callback
          if (this.onRefreshCallback) {
            this.onRefreshCallback(data.session);
          }

          // Schedule next refresh
          this.scheduleRefresh(data.session);

          return data.session;
        }

        // No session returned
        throw new TokenRefreshError('No session returned from refresh', attempt, false);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        this.log(`Refresh attempt ${attempt + 1} failed:`, lastError.message);

        // Check if error is recoverable
        if (error instanceof TokenRefreshError && !error.recoverable) {
          break;
        }

        // Apply exponential backoff before retrying
        if (attempt < MAX_REFRESH_RETRIES - 1) {
          const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
          this.log(`Waiting ${delay}ms before retry`);
          await this.sleep(delay);
        }
      }
    }

    // All retries exhausted
    this.status = 'failed';
    const finalError = new TokenRefreshError(
      lastError?.message || 'Token refresh failed after all retries',
      MAX_REFRESH_RETRIES,
      true,
      lastError || undefined
    );

    // Reject all queued requests
    this.rejectQueue(finalError);

    throw finalError;
  }

  // ==========================================================================
  // Queue Management
  // ==========================================================================

  /**
   * Resolve all queued requests with the new session
   */
  private resolveQueue(session: Session | null): void {
    const queue = [...this.requestQueue];
    this.requestQueue = [];

    queue.forEach(({ resolve }) => {
      resolve(session);
    });
  }

  /**
   * Reject all queued requests with an error
   */
  private rejectQueue(error: Error): void {
    const queue = [...this.requestQueue];
    this.requestQueue = [];

    queue.forEach(({ reject }) => {
      reject(error);
    });
  }

  // ==========================================================================
  // Token Expiration Check
  // ==========================================================================

  /**
   * Check if the current token is expired
   */
  isTokenExpired(): boolean {
    if (!this.currentSession?.expires_at) {
      return true;
    }

    const expiresAtMs = this.currentSession.expires_at * 1000;
    const now = Date.now();
    const skewBuffer = CLOCK_SKEW_TOLERANCE_SECONDS * 1000;

    return now >= expiresAtMs - skewBuffer;
  }

  /**
   * Check if the current token needs refresh soon
   */
  needsRefresh(): boolean {
    if (!this.currentSession?.expires_at) {
      return true;
    }

    const expiresAtMs = this.currentSession.expires_at * 1000;
    const now = Date.now();
    const refreshBuffer = (TOKEN_REFRESH_BUFFER_SECONDS + CLOCK_SKEW_TOLERANCE_SECONDS) * 1000;

    return now >= expiresAtMs - refreshBuffer;
  }

  /**
   * Get time until token expires (in ms)
   */
  getTimeUntilExpiry(): number | null {
    if (!this.currentSession?.expires_at) {
      return null;
    }

    const expiresAtMs = this.currentSession.expires_at * 1000;
    return Math.max(0, expiresAtMs - Date.now());
  }

  // ==========================================================================
  // Ensure Valid Token
  // ==========================================================================

  /**
   * Ensure we have a valid token, refreshing if necessary
   * This is the main entry point for API calls
   */
  async ensureValidToken(): Promise<Session | null> {
    // If token is not expired, return current session
    if (this.currentSession && !this.needsRefresh()) {
      return this.currentSession;
    }

    // If token is expired or needs refresh, refresh it
    if (this.currentSession) {
      return this.refreshToken();
    }

    // No session at all
    return null;
  }

  // ==========================================================================
  // Cleanup
  // ==========================================================================

  /**
   * Clean up resources
   */
  destroy(): void {
    this.log('Destroying TokenRefreshManager');
    this.clearRefreshTimer();
    this.cleanupFunctions.forEach((fn) => fn());
    this.cleanupFunctions = [];
    this.requestQueue = [];
    this.refreshPromise = null;
    this.onRefreshCallback = null;
  }

  // ==========================================================================
  // Utilities
  // ==========================================================================

  /**
   * Sleep for specified milliseconds
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Log debug message if enabled
   */
  private log(message: string, ...args: unknown[]): void {
    if (this.enableDebugLogging) {
      console.log(`[TokenRefreshManager] ${message}`, ...args);
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let tokenRefreshManager: TokenRefreshManager | null = null;

/**
 * Get the token refresh manager singleton
 */
export function getTokenRefreshManager(): TokenRefreshManager {
  if (!tokenRefreshManager) {
    tokenRefreshManager = new TokenRefreshManager();
  }
  return tokenRefreshManager;
}

/**
 * Reset the token refresh manager singleton (for testing)
 */
export function resetTokenRefreshManager(): void {
  tokenRefreshManager?.destroy();
  tokenRefreshManager = null;
}
