/**
 * Session-Related Error Types
 *
 * Custom error classes for session management operations.
 */

// ============================================================================
// Base Session Error
// ============================================================================

/**
 * Base class for all session-related errors
 */
export class SessionError extends Error {
  /** Error code for programmatic handling */
  readonly code: string;
  /** Whether this error is recoverable */
  readonly recoverable: boolean;
  /** Original error if this wraps another error */
  readonly cause?: Error;

  constructor(
    message: string,
    code: string,
    recoverable: boolean = false,
    cause?: Error
  ) {
    super(message);
    this.name = 'SessionError';
    this.code = code;
    this.recoverable = recoverable;
    this.cause = cause;

    // Maintain proper stack trace for where error was thrown
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, SessionError);
    }
  }
}

// ============================================================================
// Token Errors
// ============================================================================

/**
 * Error thrown when token refresh fails
 */
export class TokenRefreshError extends SessionError {
  /** Number of retry attempts made */
  readonly retryCount: number;
  /** Whether max retries were exhausted */
  readonly maxRetriesExhausted: boolean;

  constructor(
    message: string,
    retryCount: number = 0,
    maxRetriesExhausted: boolean = false,
    cause?: Error
  ) {
    super(
      message,
      'TOKEN_REFRESH_FAILED',
      !maxRetriesExhausted, // Recoverable if retries not exhausted
      cause
    );
    this.name = 'TokenRefreshError';
    this.retryCount = retryCount;
    this.maxRetriesExhausted = maxRetriesExhausted;
  }
}

/**
 * Error thrown when token is expired
 */
export class TokenExpiredError extends SessionError {
  /** When the token expired */
  readonly expiredAt: number;

  constructor(expiredAt: number) {
    super(
      'Session token has expired',
      'TOKEN_EXPIRED',
      true // Recoverable via refresh or re-authentication
    );
    this.name = 'TokenExpiredError';
    this.expiredAt = expiredAt;
  }
}

/**
 * Error thrown when token is invalid or revoked
 */
export class TokenInvalidError extends SessionError {
  constructor(reason: string = 'Token is invalid or has been revoked') {
    super(
      reason,
      'TOKEN_INVALID',
      false // Not recoverable without re-authentication
    );
    this.name = 'TokenInvalidError';
  }
}

// ============================================================================
// Session State Errors
// ============================================================================

/**
 * Error thrown when no session exists
 */
export class NoSessionError extends SessionError {
  constructor() {
    super(
      'No active session found',
      'NO_SESSION',
      true // Recoverable via sign-in
    );
    this.name = 'NoSessionError';
  }
}

/**
 * Error thrown when session is in an inconsistent state
 */
export class SessionInconsistentError extends SessionError {
  /** Description of the inconsistency */
  readonly inconsistency: string;

  constructor(inconsistency: string) {
    super(
      `Session state is inconsistent: ${inconsistency}`,
      'SESSION_INCONSISTENT',
      true // Usually recoverable via session restoration
    );
    this.name = 'SessionInconsistentError';
    this.inconsistency = inconsistency;
  }
}

// ============================================================================
// Storage Errors
// ============================================================================

/**
 * Error thrown when cookies are disabled
 */
export class CookiesDisabledError extends SessionError {
  constructor() {
    super(
      'Cookies are disabled. Please enable cookies to use this application.',
      'COOKIES_DISABLED',
      false // Not recoverable without user action
    );
    this.name = 'CookiesDisabledError';
  }
}

/**
 * Error thrown when localStorage is unavailable
 */
export class StorageUnavailableError extends SessionError {
  /** Which storage type is unavailable */
  readonly storageType: 'localStorage' | 'sessionStorage' | 'cookie';

  constructor(storageType: 'localStorage' | 'sessionStorage' | 'cookie') {
    super(
      `${storageType} is not available`,
      'STORAGE_UNAVAILABLE',
      storageType !== 'cookie' // Cookies are required, others can fall back
    );
    this.name = 'StorageUnavailableError';
    this.storageType = storageType;
  }
}

/**
 * Error thrown when storage quota is exceeded
 */
export class StorageQuotaError extends SessionError {
  constructor(cause?: Error) {
    super(
      'Storage quota exceeded. Please clear some data.',
      'STORAGE_QUOTA_EXCEEDED',
      true, // Recoverable by clearing data
      cause
    );
    this.name = 'StorageQuotaError';
  }
}

// ============================================================================
// Network Errors
// ============================================================================

/**
 * Error thrown when network is unavailable
 */
export class NetworkError extends SessionError {
  constructor(cause?: Error) {
    super(
      'Network error occurred. Please check your connection.',
      'NETWORK_ERROR',
      true, // Recoverable when connection restored
      cause
    );
    this.name = 'NetworkError';
  }
}

// ============================================================================
// Cross-Tab Sync Errors
// ============================================================================

/**
 * Error thrown when cross-tab sync fails
 */
export class TabSyncError extends SessionError {
  constructor(reason: string, cause?: Error) {
    super(
      `Cross-tab synchronization failed: ${reason}`,
      'TAB_SYNC_ERROR',
      true, // Usually recoverable
      cause
    );
    this.name = 'TabSyncError';
  }
}

// ============================================================================
// Authentication Errors
// ============================================================================

/**
 * Error thrown when re-authentication is required
 */
export class ReauthenticationRequiredError extends SessionError {
  /** Reason re-authentication is needed */
  readonly reason: 'expired' | 'revoked' | 'security';

  constructor(reason: 'expired' | 'revoked' | 'security' = 'expired') {
    const messages = {
      expired: 'Your session has expired. Please sign in again.',
      revoked: 'Your session was revoked. Please sign in again.',
      security: 'For security reasons, please sign in again.',
    };

    super(
      messages[reason],
      'REAUTHENTICATION_REQUIRED',
      true // Recoverable via re-authentication
    );
    this.name = 'ReauthenticationRequiredError';
    this.reason = reason;
  }
}

// ============================================================================
// Error Type Guards
// ============================================================================

/**
 * Check if an error is a session-related error
 */
export function isSessionError(error: unknown): error is SessionError {
  return error instanceof SessionError;
}

/**
 * Check if an error is recoverable
 */
export function isRecoverableError(error: unknown): boolean {
  if (isSessionError(error)) {
    return error.recoverable;
  }
  return false;
}

/**
 * Check if error requires re-authentication
 */
export function requiresReauthentication(error: unknown): boolean {
  return (
    error instanceof ReauthenticationRequiredError ||
    error instanceof TokenInvalidError ||
    (error instanceof TokenRefreshError && error.maxRetriesExhausted)
  );
}

// ============================================================================
// Error Factory
// ============================================================================

/**
 * Create appropriate session error from API response
 */
export function createSessionErrorFromResponse(
  status: number,
  message?: string
): SessionError {
  switch (status) {
    case 401:
      return new TokenExpiredError(Date.now());
    case 403:
      return new TokenInvalidError(message || 'Access forbidden');
    case 0:
      return new NetworkError();
    default:
      return new SessionError(
        message || `Request failed with status ${status}`,
        'API_ERROR',
        status >= 500 // Server errors are potentially recoverable
      );
  }
}
