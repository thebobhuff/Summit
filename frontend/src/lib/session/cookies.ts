/**
 * Cookie Utility Functions
 *
 * Secure cookie management for session persistence.
 * Note: Supabase handles HttpOnly cookies server-side. These utilities
 * are for client-accessible session indicators and preferences.
 */

import { STORAGE_KEYS, type SessionPersistenceMode, SESSION_DURATION_DAYS } from './types';

// ============================================================================
// Cookie Options
// ============================================================================

interface CookieOptions {
  /** Cookie expiration in days (undefined = session cookie) */
  expires?: number;
  /** Cookie path */
  path?: string;
  /** SameSite attribute */
  sameSite?: 'strict' | 'lax' | 'none';
  /** Secure flag (HTTPS only) */
  secure?: boolean;
}

/** Default cookie options for secure cookies */
const DEFAULT_COOKIE_OPTIONS: CookieOptions = {
  path: '/',
  sameSite: 'lax',
  secure: typeof window !== 'undefined' && window.location.protocol === 'https:',
};

// ============================================================================
// Core Cookie Functions
// ============================================================================

/**
 * Set a cookie with the given name, value, and options
 */
export function setCookie(
  name: string,
  value: string,
  options: CookieOptions = {}
): void {
  if (typeof document === 'undefined') return;

  const opts = { ...DEFAULT_COOKIE_OPTIONS, ...options };
  let cookieString = `${encodeURIComponent(name)}=${encodeURIComponent(value)}`;

  if (opts.expires !== undefined) {
    const expirationDate = new Date();
    expirationDate.setDate(expirationDate.getDate() + opts.expires);
    cookieString += `; expires=${expirationDate.toUTCString()}`;
  }

  if (opts.path) {
    cookieString += `; path=${opts.path}`;
  }

  if (opts.sameSite) {
    cookieString += `; SameSite=${opts.sameSite}`;
  }

  if (opts.secure) {
    cookieString += '; Secure';
  }

  document.cookie = cookieString;
}

/**
 * Get a cookie value by name
 */
export function getCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;

  const cookies = document.cookie.split(';');
  const encodedName = encodeURIComponent(name);

  for (const cookie of cookies) {
    const [cookieName, cookieValue] = cookie.trim().split('=');
    if (cookieName === encodedName) {
      return decodeURIComponent(cookieValue);
    }
  }

  return null;
}

/**
 * Delete a cookie by name
 */
export function deleteCookie(name: string, path: string = '/'): void {
  if (typeof document === 'undefined') return;

  // Set expiration to past date to delete the cookie
  document.cookie = `${encodeURIComponent(name)}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=${path}`;
}

/**
 * Check if a cookie exists
 */
export function hasCookie(name: string): boolean {
  return getCookie(name) !== null;
}

// ============================================================================
// Session Cookie Functions
// ============================================================================

/**
 * Set session indicator cookie
 * This is a client-accessible cookie for quick session checks
 */
export function setSessionIndicatorCookie(
  userId: string,
  persistenceMode: SessionPersistenceMode
): void {
  const value = JSON.stringify({
    userId,
    timestamp: Date.now(),
    mode: persistenceMode,
  });

  setCookie(STORAGE_KEYS.SESSION_INDICATOR, value, {
    expires: persistenceMode === 'persistent' ? SESSION_DURATION_DAYS : undefined,
  });
}

/**
 * Get session indicator from cookie
 */
export function getSessionIndicatorCookie(): {
  userId: string;
  timestamp: number;
  mode: SessionPersistenceMode;
} | null {
  const value = getCookie(STORAGE_KEYS.SESSION_INDICATOR);
  if (!value) return null;

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

/**
 * Clear session indicator cookie
 */
export function clearSessionIndicatorCookie(): void {
  deleteCookie(STORAGE_KEYS.SESSION_INDICATOR);
}

/**
 * Set "Remember Me" preference cookie
 */
export function setRememberMeCookie(rememberMe: boolean): void {
  setCookie(STORAGE_KEYS.REMEMBER_ME, rememberMe ? 'true' : 'false', {
    // Store preference for 1 year
    expires: 365,
  });
}

/**
 * Get "Remember Me" preference from cookie
 * Defaults to true if not set
 */
export function getRememberMeCookie(): boolean {
  const value = getCookie(STORAGE_KEYS.REMEMBER_ME);
  // Default to true (remember me enabled by default)
  return value !== 'false';
}

/**
 * Update last activity timestamp cookie
 */
export function updateLastActivityCookie(): void {
  setCookie(STORAGE_KEYS.LAST_ACTIVITY, Date.now().toString(), {
    expires: SESSION_DURATION_DAYS,
  });
}

/**
 * Get last activity timestamp from cookie
 */
export function getLastActivityCookie(): number | null {
  const value = getCookie(STORAGE_KEYS.LAST_ACTIVITY);
  if (!value) return null;

  const timestamp = parseInt(value, 10);
  return isNaN(timestamp) ? null : timestamp;
}

// ============================================================================
// Cookie Detection
// ============================================================================

/**
 * Check if cookies are enabled in the browser
 */
export function areCookiesEnabled(): boolean {
  if (typeof document === 'undefined') return false;

  try {
    // Try to set a test cookie
    const testKey = '__summit_cookie_test__';
    document.cookie = `${testKey}=1; SameSite=Strict`;

    // Check if the cookie was set
    const cookiesEnabled = document.cookie.includes(testKey);

    // Clean up test cookie
    document.cookie = `${testKey}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;

    return cookiesEnabled;
  } catch {
    return false;
  }
}

/**
 * Clear all session-related cookies
 */
export function clearAllSessionCookies(): void {
  deleteCookie(STORAGE_KEYS.SESSION_INDICATOR);
  deleteCookie(STORAGE_KEYS.LAST_ACTIVITY);
  // Note: Don't clear REMEMBER_ME as it's a user preference, not session data
}
