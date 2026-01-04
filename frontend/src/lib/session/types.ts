/**
 * Session Management Types and Constants
 *
 * Core type definitions for session management, token handling,
 * and cross-tab synchronization.
 */

// ============================================================================
// Constants
// ============================================================================

/** Session duration in days when "Remember Me" is enabled */
export const SESSION_DURATION_DAYS = 30;

/** Session duration in milliseconds */
export const SESSION_DURATION_MS = SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000;

/** Access token refresh buffer - refresh before expiry (in seconds) */
export const TOKEN_REFRESH_BUFFER_SECONDS = 60;

/** Clock skew tolerance for token expiration checks (in seconds) */
export const CLOCK_SKEW_TOLERANCE_SECONDS = 30;

/** Maximum retry attempts for token refresh */
export const MAX_REFRESH_RETRIES = 3;

/** Base delay for exponential backoff (in milliseconds) */
export const RETRY_BASE_DELAY_MS = 1000;

/** Cross-tab sync timeout (in milliseconds) */
export const TAB_SYNC_TIMEOUT_MS = 3000;

/** Local storage keys */
export const STORAGE_KEYS = {
  SESSION_INDICATOR: 'summit_session_indicator',
  REMEMBER_ME: 'summit_remember_me',
  LAST_ACTIVITY: 'summit_last_activity',
  DRAFT_BACKUP: 'summit_draft_backup',
  SESSION_ID: 'summit_session_id',
} as const;

/** BroadcastChannel names */
export const BROADCAST_CHANNELS = {
  AUTH_STATE: 'summit_auth_state',
  TOKEN_REFRESH: 'summit_token_refresh',
} as const;

// ============================================================================
// Session Types
// ============================================================================

/** Session persistence mode */
export type SessionPersistenceMode = 'persistent' | 'session-only';

/** Session status for health monitoring */
export type SessionStatus =
  | 'active'
  | 'refreshing'
  | 'expired'
  | 'error'
  | 'none';

/** Token refresh status */
export type RefreshStatus =
  | 'idle'
  | 'pending'
  | 'success'
  | 'failed';

/** Session indicator stored in localStorage */
export interface SessionIndicator {
  /** Whether user has an active session */
  hasSession: boolean;
  /** User ID for quick verification */
  userId: string | null;
  /** Timestamp when indicator was last updated */
  updatedAt: number;
  /** Session persistence mode */
  persistenceMode: SessionPersistenceMode;
}

/** Session metadata for tracking */
export interface SessionMetadata {
  /** Unique session identifier */
  sessionId: string;
  /** User ID */
  userId: string;
  /** When the session was created */
  createdAt: number;
  /** When the session was last refreshed */
  lastRefreshedAt: number;
  /** When the access token expires */
  expiresAt: number;
  /** Session persistence mode */
  persistenceMode: SessionPersistenceMode;
}

/** Session health check result */
export interface SessionHealth {
  /** Current session status */
  status: SessionStatus;
  /** Whether tokens are valid */
  isValid: boolean;
  /** Time until token expiration (ms), null if no session */
  expiresIn: number | null;
  /** Whether a refresh is needed soon */
  needsRefresh: boolean;
  /** Any error message */
  error: string | null;
}

// ============================================================================
// Cross-Tab Sync Types
// ============================================================================

/** Message types for cross-tab communication */
export type TabSyncMessageType =
  | 'SIGN_OUT'
  | 'SIGN_IN'
  | 'TOKEN_REFRESHED'
  | 'TOKEN_REFRESH_STARTED'
  | 'SESSION_EXPIRED'
  | 'PING'
  | 'PONG';

/** Base message structure for cross-tab sync */
export interface TabSyncMessage {
  /** Message type */
  type: TabSyncMessageType;
  /** Unique message ID */
  messageId: string;
  /** Sender tab ID */
  senderId: string;
  /** Timestamp when message was sent */
  timestamp: number;
  /** Optional payload */
  payload?: unknown;
}

/** Sign out message payload */
export interface SignOutPayload {
  /** Reason for sign out */
  reason: 'user_action' | 'session_expired' | 'token_revoked';
}

/** Token refreshed message payload */
export interface TokenRefreshedPayload {
  /** New access token expiration timestamp */
  expiresAt: number;
  /** User ID to verify session match */
  userId: string;
}

// ============================================================================
// Token Refresh Types
// ============================================================================

/** Token refresh request in queue */
export interface RefreshQueueItem {
  /** Request ID */
  id: string;
  /** Resolve function for promise */
  resolve: (value: boolean) => void;
  /** Reject function for promise */
  reject: (error: Error) => void;
  /** Timeout ID for cleanup */
  timeoutId: ReturnType<typeof setTimeout>;
}

/** Token refresh result */
export interface RefreshResult {
  /** Whether refresh was successful */
  success: boolean;
  /** New expiration timestamp if successful */
  expiresAt?: number;
  /** Error message if failed */
  error?: string;
  /** Number of retry attempts made */
  retryCount: number;
}

// ============================================================================
// Draft Preservation Types
// ============================================================================

/** Types of drafts that can be preserved */
export type DraftType = 'email' | 'task' | 'note' | 'form';

/** Draft backup entry */
export interface DraftBackup {
  /** Unique draft ID */
  id: string;
  /** Type of draft */
  type: DraftType;
  /** Draft content */
  content: unknown;
  /** When the draft was backed up */
  backedUpAt: number;
  /** Original context (e.g., email thread ID, task ID) */
  context?: Record<string, unknown>;
}

/** Draft preservation state */
export interface DraftPreservationState {
  /** All preserved drafts */
  drafts: DraftBackup[];
  /** When state was last updated */
  lastUpdatedAt: number;
}

// ============================================================================
// Event Types
// ============================================================================

/** Session event types for logging/analytics */
export type SessionEventType =
  | 'login'
  | 'logout'
  | 'token_refresh'
  | 'session_expired'
  | 'session_restored'
  | 'tab_sync'
  | 'draft_preserved'
  | 'draft_recovered'
  | 'error';

/** Session event for audit logging */
export interface SessionEvent {
  /** Event type */
  type: SessionEventType;
  /** Event timestamp */
  timestamp: number;
  /** User ID if available */
  userId?: string;
  /** Session ID if available */
  sessionId?: string;
  /** Additional event data */
  data?: Record<string, unknown>;
}

// ============================================================================
// Configuration Types
// ============================================================================

/** Session manager configuration */
export interface SessionManagerConfig {
  /** Session persistence mode */
  persistenceMode: SessionPersistenceMode;
  /** Whether to enable cross-tab sync */
  enableTabSync: boolean;
  /** Whether to enable draft preservation */
  enableDraftPreservation: boolean;
  /** Whether to enable debug logging */
  enableDebugLogging: boolean;
  /** Custom token refresh buffer (seconds) */
  tokenRefreshBuffer?: number;
  /** Custom max refresh retries */
  maxRefreshRetries?: number;
}

/** Default session manager configuration */
export const DEFAULT_SESSION_CONFIG: SessionManagerConfig = {
  persistenceMode: 'persistent',
  enableTabSync: true,
  enableDraftPreservation: true,
  enableDebugLogging: process.env.NODE_ENV === 'development',
};
