/**
 * BroadcastChannel Wrapper for Cross-Tab Communication
 *
 * Provides reliable cross-tab messaging with localStorage fallback
 * for browsers without BroadcastChannel support.
 */

import {
  BROADCAST_CHANNELS,
  STORAGE_KEYS,
  type TabSyncMessage,
  type TabSyncMessageType,
} from './types';

// ============================================================================
// Types
// ============================================================================

type MessageHandler = (message: TabSyncMessage) => void;

interface StorageMessage {
  message: TabSyncMessage;
  timestamp: number;
}

// ============================================================================
// Unique Tab ID
// ============================================================================

/**
 * Generate a unique ID for this tab instance
 */
function generateTabId(): string {
  return `tab_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/** This tab's unique identifier */
const TAB_ID = typeof window !== 'undefined' ? generateTabId() : 'server';

/**
 * Get the current tab's ID
 */
export function getTabId(): string {
  return TAB_ID;
}

// ============================================================================
// BroadcastChannel Detection
// ============================================================================

/**
 * Check if BroadcastChannel API is available
 */
function isBroadcastChannelSupported(): boolean {
  return typeof window !== 'undefined' && 'BroadcastChannel' in window;
}

// ============================================================================
// SessionBroadcast Class
// ============================================================================

/**
 * Cross-tab communication manager with automatic fallback
 */
export class SessionBroadcast {
  private channelName: string;
  private channel: BroadcastChannel | null = null;
  private handlers: Set<MessageHandler> = new Set();
  private isUsingFallback: boolean = false;
  private storageKey: string;
  private lastProcessedTimestamp: number = 0;

  constructor(channelName: string = BROADCAST_CHANNELS.AUTH_STATE) {
    this.channelName = channelName;
    this.storageKey = `${STORAGE_KEYS.SESSION_INDICATOR}_broadcast_${channelName}`;

    if (typeof window !== 'undefined') {
      this.initialize();
    }
  }

  /**
   * Initialize the broadcast channel or fallback
   */
  private initialize(): void {
    if (isBroadcastChannelSupported()) {
      this.initializeBroadcastChannel();
    } else {
      this.initializeStorageFallback();
    }
  }

  /**
   * Initialize native BroadcastChannel
   */
  private initializeBroadcastChannel(): void {
    try {
      this.channel = new BroadcastChannel(this.channelName);
      this.channel.onmessage = (event: MessageEvent<TabSyncMessage>) => {
        // Ignore messages from self
        if (event.data.senderId === TAB_ID) return;
        this.notifyHandlers(event.data);
      };
      this.isUsingFallback = false;
    } catch (error) {
      console.warn('BroadcastChannel failed, falling back to localStorage:', error);
      this.initializeStorageFallback();
    }
  }

  /**
   * Initialize localStorage fallback for cross-tab communication
   */
  private initializeStorageFallback(): void {
    this.isUsingFallback = true;
    this.lastProcessedTimestamp = Date.now();

    // Listen for storage events from other tabs
    window.addEventListener('storage', this.handleStorageEvent);
  }

  /**
   * Handle storage events for fallback mechanism
   */
  private handleStorageEvent = (event: StorageEvent): void => {
    if (event.key !== this.storageKey || !event.newValue) return;

    try {
      const data: StorageMessage = JSON.parse(event.newValue);

      // Ignore old messages and messages from self
      if (
        data.timestamp <= this.lastProcessedTimestamp ||
        data.message.senderId === TAB_ID
      ) {
        return;
      }

      this.lastProcessedTimestamp = data.timestamp;
      this.notifyHandlers(data.message);
    } catch (error) {
      console.error('Failed to parse broadcast message from storage:', error);
    }
  };

  /**
   * Notify all registered handlers of a message
   */
  private notifyHandlers(message: TabSyncMessage): void {
    this.handlers.forEach((handler) => {
      try {
        handler(message);
      } catch (error) {
        console.error('Broadcast handler error:', error);
      }
    });
  }

  /**
   * Post a message to all other tabs
   */
  postMessage(type: TabSyncMessageType, payload?: unknown): void {
    const message: TabSyncMessage = {
      type,
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      senderId: TAB_ID,
      timestamp: Date.now(),
      payload,
    };

    if (this.channel && !this.isUsingFallback) {
      // Use native BroadcastChannel
      this.channel.postMessage(message);
    } else if (typeof localStorage !== 'undefined') {
      // Use localStorage fallback
      const storageMessage: StorageMessage = {
        message,
        timestamp: Date.now(),
      };

      try {
        localStorage.setItem(this.storageKey, JSON.stringify(storageMessage));
        // Clean up immediately - other tabs will have already received the event
        setTimeout(() => {
          try {
            localStorage.removeItem(this.storageKey);
          } catch {
            // Ignore cleanup errors
          }
        }, 100);
      } catch (error) {
        console.error('Failed to post message via storage fallback:', error);
      }
    }
  }

  /**
   * Subscribe to messages from other tabs
   */
  subscribe(handler: MessageHandler): () => void {
    this.handlers.add(handler);

    // Return unsubscribe function
    return () => {
      this.handlers.delete(handler);
    };
  }

  /**
   * Subscribe to a specific message type
   */
  subscribeToType(
    type: TabSyncMessageType,
    handler: (message: TabSyncMessage) => void
  ): () => void {
    const filteredHandler: MessageHandler = (message) => {
      if (message.type === type) {
        handler(message);
      }
    };

    return this.subscribe(filteredHandler);
  }

  /**
   * Check if using localStorage fallback
   */
  isUsingStorageFallback(): boolean {
    return this.isUsingFallback;
  }

  /**
   * Close the broadcast channel and clean up
   */
  close(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    if (this.isUsingFallback) {
      window.removeEventListener('storage', this.handleStorageEvent);
    }

    this.handlers.clear();
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

let authBroadcast: SessionBroadcast | null = null;
let tokenBroadcast: SessionBroadcast | null = null;

/**
 * Get the auth state broadcast channel (singleton)
 */
export function getAuthBroadcast(): SessionBroadcast {
  if (!authBroadcast) {
    authBroadcast = new SessionBroadcast(BROADCAST_CHANNELS.AUTH_STATE);
  }
  return authBroadcast;
}

/**
 * Get the token refresh broadcast channel (singleton)
 */
export function getTokenBroadcast(): SessionBroadcast {
  if (!tokenBroadcast) {
    tokenBroadcast = new SessionBroadcast(BROADCAST_CHANNELS.TOKEN_REFRESH);
  }
  return tokenBroadcast;
}

/**
 * Broadcast a sign-out event to all tabs
 */
export function broadcastSignOut(reason: 'user_action' | 'session_expired' | 'token_revoked'): void {
  getAuthBroadcast().postMessage('SIGN_OUT', { reason });
}

/**
 * Broadcast a sign-in event to all tabs
 */
export function broadcastSignIn(userId: string): void {
  getAuthBroadcast().postMessage('SIGN_IN', { userId });
}

/**
 * Broadcast a token refresh event to all tabs
 */
export function broadcastTokenRefreshed(expiresAt: number, userId: string): void {
  getTokenBroadcast().postMessage('TOKEN_REFRESHED', { expiresAt, userId });
}

/**
 * Broadcast that a token refresh has started (to prevent duplicates)
 */
export function broadcastTokenRefreshStarted(): void {
  getTokenBroadcast().postMessage('TOKEN_REFRESH_STARTED', { tabId: TAB_ID });
}

/**
 * Broadcast a session expired event to all tabs
 */
export function broadcastSessionExpired(): void {
  getAuthBroadcast().postMessage('SESSION_EXPIRED', {});
}

/**
 * Clean up all broadcast channels
 */
export function cleanupBroadcasts(): void {
  authBroadcast?.close();
  authBroadcast = null;
  tokenBroadcast?.close();
  tokenBroadcast = null;
}
