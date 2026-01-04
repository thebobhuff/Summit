/**
 * TabSyncManager
 *
 * Manages session state synchronization across browser tabs.
 * Handles sign-out propagation, token updates, and visibility changes.
 */

import {
  type TabSyncMessage,
  type SignOutPayload,
  type TokenRefreshedPayload,
  TAB_SYNC_TIMEOUT_MS,
} from './types';
import {
  getAuthBroadcast,
  getTokenBroadcast,
  broadcastSignOut,
  broadcastSignIn,
  broadcastSessionExpired,
  getTabId,
  type SessionBroadcast,
} from './broadcast';

// ============================================================================
// Types
// ============================================================================

type SignOutHandler = (reason: SignOutPayload['reason']) => void;
type SignInHandler = (userId: string) => void;
type TokenRefreshedHandler = (expiresAt: number, userId: string) => void;
type SessionExpiredHandler = () => void;
type VisibilityChangeHandler = (isVisible: boolean) => void;

interface TabSyncHandlers {
  onSignOut?: SignOutHandler;
  onSignIn?: SignInHandler;
  onTokenRefreshed?: TokenRefreshedHandler;
  onSessionExpired?: SessionExpiredHandler;
  onVisibilityChange?: VisibilityChangeHandler;
}

// ============================================================================
// TabSyncManager Class
// ============================================================================

/**
 * Manages cross-tab session synchronization
 */
export class TabSyncManager {
  private authBroadcast: SessionBroadcast;
  private tokenBroadcast: SessionBroadcast;
  private handlers: TabSyncHandlers = {};
  private cleanupFunctions: Array<() => void> = [];
  private isLeader: boolean = false;
  private lastTokenRefreshTime: number = 0;
  private refreshLockTimeout: number = 5000; // 5 seconds
  private enableDebugLogging: boolean;

  constructor(enableDebugLogging: boolean = process.env.NODE_ENV === 'development') {
    this.enableDebugLogging = enableDebugLogging;
    this.authBroadcast = getAuthBroadcast();
    this.tokenBroadcast = getTokenBroadcast();
  }

  // ==========================================================================
  // Initialization
  // ==========================================================================

  /**
   * Initialize the tab sync manager
   */
  initialize(): void {
    this.log('Initializing TabSyncManager');
    this.setupAuthBroadcastListeners();
    this.setupTokenBroadcastListeners();
    this.setupVisibilityListener();
    this.setupFocusListener();
  }

  /**
   * Set up auth broadcast listeners
   */
  private setupAuthBroadcastListeners(): void {
    // Sign out from other tabs
    const unsubSignOut = this.authBroadcast.subscribeToType('SIGN_OUT', (message) => {
      const payload = message.payload as SignOutPayload;
      this.log('Received SIGN_OUT from another tab', payload);
      this.handlers.onSignOut?.(payload.reason);
    });

    // Sign in from other tabs
    const unsubSignIn = this.authBroadcast.subscribeToType('SIGN_IN', (message) => {
      const payload = message.payload as { userId: string };
      this.log('Received SIGN_IN from another tab', payload);
      this.handlers.onSignIn?.(payload.userId);
    });

    // Session expired from other tabs
    const unsubExpired = this.authBroadcast.subscribeToType('SESSION_EXPIRED', () => {
      this.log('Received SESSION_EXPIRED from another tab');
      this.handlers.onSessionExpired?.();
    });

    this.cleanupFunctions.push(unsubSignOut, unsubSignIn, unsubExpired);
  }

  /**
   * Set up token broadcast listeners
   */
  private setupTokenBroadcastListeners(): void {
    // Token refreshed by another tab
    const unsubRefreshed = this.tokenBroadcast.subscribeToType('TOKEN_REFRESHED', (message) => {
      const payload = message.payload as TokenRefreshedPayload;
      this.log('Received TOKEN_REFRESHED from another tab', payload);
      this.lastTokenRefreshTime = Date.now();
      this.handlers.onTokenRefreshed?.(payload.expiresAt, payload.userId);
    });

    // Token refresh started by another tab
    const unsubStarted = this.tokenBroadcast.subscribeToType('TOKEN_REFRESH_STARTED', (message) => {
      this.log('Another tab started token refresh');
      // Another tab is handling refresh, we should wait
      this.isLeader = false;
    });

    this.cleanupFunctions.push(unsubRefreshed, unsubStarted);
  }

  /**
   * Set up visibility change listener
   */
  private setupVisibilityListener(): void {
    if (typeof document === 'undefined') return;

    const handleVisibilityChange = () => {
      const isVisible = document.visibilityState === 'visible';
      this.log('Visibility changed:', isVisible ? 'visible' : 'hidden');

      if (isVisible) {
        // Tab became visible - check for session changes
        this.handlers.onVisibilityChange?.(true);
      } else {
        this.handlers.onVisibilityChange?.(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    this.cleanupFunctions.push(() => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    });
  }

  /**
   * Set up focus listener for additional sync triggers
   */
  private setupFocusListener(): void {
    if (typeof window === 'undefined') return;

    const handleFocus = () => {
      this.log('Window gained focus');
      // Trigger visibility handler when window is focused
      this.handlers.onVisibilityChange?.(true);
    };

    window.addEventListener('focus', handleFocus);
    this.cleanupFunctions.push(() => {
      window.removeEventListener('focus', handleFocus);
    });
  }

  // ==========================================================================
  // Handler Registration
  // ==========================================================================

  /**
   * Register a handler for sign-out events from other tabs
   */
  onSignOut(handler: SignOutHandler): void {
    this.handlers.onSignOut = handler;
  }

  /**
   * Register a handler for sign-in events from other tabs
   */
  onSignIn(handler: SignInHandler): void {
    this.handlers.onSignIn = handler;
  }

  /**
   * Register a handler for token refresh events from other tabs
   */
  onTokenRefreshed(handler: TokenRefreshedHandler): void {
    this.handlers.onTokenRefreshed = handler;
  }

  /**
   * Register a handler for session expired events from other tabs
   */
  onSessionExpired(handler: SessionExpiredHandler): void {
    this.handlers.onSessionExpired = handler;
  }

  /**
   * Register a handler for visibility changes
   */
  onVisibilityChange(handler: VisibilityChangeHandler): void {
    this.handlers.onVisibilityChange = handler;
  }

  // ==========================================================================
  // Broadcasting
  // ==========================================================================

  /**
   * Broadcast sign-out to all other tabs
   */
  broadcastSignOut(reason: SignOutPayload['reason']): void {
    this.log('Broadcasting SIGN_OUT', { reason });
    broadcastSignOut(reason);
  }

  /**
   * Broadcast sign-in to all other tabs
   */
  broadcastSignIn(userId: string): void {
    this.log('Broadcasting SIGN_IN', { userId });
    broadcastSignIn(userId);
  }

  /**
   * Broadcast session expired to all other tabs
   */
  broadcastSessionExpired(): void {
    this.log('Broadcasting SESSION_EXPIRED');
    broadcastSessionExpired();
  }

  // ==========================================================================
  // Token Refresh Coordination
  // ==========================================================================

  /**
   * Check if this tab should handle token refresh
   * Returns true if this tab should be the leader
   */
  shouldHandleRefresh(): boolean {
    const now = Date.now();
    const timeSinceLastRefresh = now - this.lastTokenRefreshTime;

    // If a recent refresh happened (from any tab), don't refresh again
    if (timeSinceLastRefresh < this.refreshLockTimeout) {
      this.log('Skipping refresh - recent refresh detected');
      return false;
    }

    // This tab will handle the refresh
    this.isLeader = true;
    return true;
  }

  /**
   * Check if this tab is currently the refresh leader
   */
  isRefreshLeader(): boolean {
    return this.isLeader;
  }

  /**
   * Reset leader status (after refresh completes)
   */
  resetLeaderStatus(): void {
    this.isLeader = false;
  }

  // ==========================================================================
  // Conflict Resolution
  // ==========================================================================

  /**
   * Handle potential session conflicts between tabs
   * This is called when we detect different sessions in different tabs
   */
  handleConflict(localUserId: string | null, remoteUserId: string): void {
    this.log('Session conflict detected', { localUserId, remoteUserId });

    if (!localUserId) {
      // No local session - the remote session takes precedence
      this.handlers.onSignIn?.(remoteUserId);
    } else if (localUserId !== remoteUserId) {
      // Different users - sign out the local session
      // This could happen if someone signs out and a different user signs in
      this.log('Different users detected - updating local session');
      this.handlers.onSignIn?.(remoteUserId);
    }
    // Same user - no conflict
  }

  // ==========================================================================
  // Utility
  // ==========================================================================

  /**
   * Get this tab's unique ID
   */
  getTabId(): string {
    return getTabId();
  }

  /**
   * Check if tab is currently visible
   */
  isTabVisible(): boolean {
    if (typeof document === 'undefined') return true;
    return document.visibilityState === 'visible';
  }

  // ==========================================================================
  // Cleanup
  // ==========================================================================

  /**
   * Clean up all resources
   */
  destroy(): void {
    this.log('Destroying TabSyncManager');
    this.cleanupFunctions.forEach((fn) => fn());
    this.cleanupFunctions = [];
    this.handlers = {};
  }

  // ==========================================================================
  // Debug Logging
  // ==========================================================================

  /**
   * Log debug message if enabled
   */
  private log(message: string, data?: unknown): void {
    if (this.enableDebugLogging) {
      console.log(`[TabSyncManager] ${message}`, data || '');
    }
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let tabSyncManager: TabSyncManager | null = null;

/**
 * Get the tab sync manager singleton
 */
export function getTabSyncManager(): TabSyncManager {
  if (!tabSyncManager) {
    tabSyncManager = new TabSyncManager();
  }
  return tabSyncManager;
}

/**
 * Reset the tab sync manager singleton (for testing)
 */
export function resetTabSyncManager(): void {
  tabSyncManager?.destroy();
  tabSyncManager = null;
}
