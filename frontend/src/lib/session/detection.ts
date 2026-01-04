/**
 * Feature Detection Utilities
 *
 * Utilities for detecting browser capabilities related to session management,
 * including cookies, localStorage, and other required features.
 */

import { areCookiesEnabled } from './cookies';
import { isLocalStorageAvailable, isSessionStorageAvailable } from './storage';

// ============================================================================
// Types
// ============================================================================

/** Browser capability check result */
export interface CapabilityCheckResult {
  /** Whether the capability is available */
  available: boolean;
  /** Human-readable description of the issue if not available */
  issue?: string;
  /** Suggested action to resolve the issue */
  suggestion?: string;
}

/** Full browser capabilities report */
export interface BrowserCapabilities {
  /** Cookie support */
  cookies: CapabilityCheckResult;
  /** localStorage support */
  localStorage: CapabilityCheckResult;
  /** sessionStorage support */
  sessionStorage: CapabilityCheckResult;
  /** BroadcastChannel support */
  broadcastChannel: CapabilityCheckResult;
  /** Whether all required capabilities are available */
  allRequired: boolean;
  /** Whether session management can work (potentially with reduced functionality) */
  canFunction: boolean;
  /** List of missing required capabilities */
  missingRequired: string[];
  /** List of missing optional capabilities */
  missingOptional: string[];
}

// ============================================================================
// Individual Capability Checks
// ============================================================================

/**
 * Check if cookies are available and enabled
 */
export function checkCookies(): CapabilityCheckResult {
  const available = areCookiesEnabled();

  if (!available) {
    return {
      available: false,
      issue: 'Cookies are disabled in your browser',
      suggestion: 'Enable cookies in your browser settings to sign in and stay logged in',
    };
  }

  return { available: true };
}

/**
 * Check if localStorage is available
 */
export function checkLocalStorage(): CapabilityCheckResult {
  const available = isLocalStorageAvailable();

  if (!available) {
    return {
      available: false,
      issue: 'Local storage is not available',
      suggestion: 'Enable local storage in your browser settings or disable private browsing mode',
    };
  }

  return { available: true };
}

/**
 * Check if sessionStorage is available
 */
export function checkSessionStorage(): CapabilityCheckResult {
  const available = isSessionStorageAvailable();

  if (!available) {
    return {
      available: false,
      issue: 'Session storage is not available',
      suggestion: 'Enable session storage in your browser settings or disable private browsing mode',
    };
  }

  return { available: true };
}

/**
 * Check if BroadcastChannel is available
 */
export function checkBroadcastChannel(): CapabilityCheckResult {
  const available = typeof window !== 'undefined' && 'BroadcastChannel' in window;

  if (!available) {
    return {
      available: false,
      issue: 'BroadcastChannel is not supported',
      suggestion: 'Update your browser to the latest version for multi-tab synchronization',
    };
  }

  return { available: true };
}

// ============================================================================
// Full Capability Check
// ============================================================================

/**
 * Run all capability checks and return a comprehensive report
 */
export function checkBrowserCapabilities(): BrowserCapabilities {
  const cookies = checkCookies();
  const localStorage = checkLocalStorage();
  const sessionStorage = checkSessionStorage();
  const broadcastChannel = checkBroadcastChannel();

  // Required capabilities - app won't work without these
  const requiredCapabilities = {
    cookies,
    localStorage,
  };

  // Optional capabilities - app works but with reduced functionality
  const optionalCapabilities = {
    sessionStorage,
    broadcastChannel,
  };

  const missingRequired = Object.entries(requiredCapabilities)
    .filter(([, result]) => !result.available)
    .map(([name]) => name);

  const missingOptional = Object.entries(optionalCapabilities)
    .filter(([, result]) => !result.available)
    .map(([name]) => name);

  const allRequired = missingRequired.length === 0;

  // App can function if cookies are enabled (localStorage has fallback)
  const canFunction = cookies.available;

  return {
    cookies,
    localStorage,
    sessionStorage,
    broadcastChannel,
    allRequired,
    canFunction,
    missingRequired,
    missingOptional,
  };
}

// ============================================================================
// Private Browsing Detection
// ============================================================================

/**
 * Detect if the browser is in private/incognito mode
 * Note: This is a heuristic and may not be 100% accurate
 */
export async function detectPrivateBrowsing(): Promise<boolean> {
  if (typeof window === 'undefined') return false;

  // Check localStorage quota (Safari private mode has 0 quota)
  try {
    const testKey = '__summit_private_test__';
    localStorage.setItem(testKey, 'test');
    localStorage.removeItem(testKey);
  } catch {
    return true; // Likely private mode
  }

  // Check IndexedDB (some private modes block it)
  if ('indexedDB' in window) {
    try {
      const db = await new Promise<IDBDatabase | null>((resolve, reject) => {
        const request = indexedDB.open('__summit_private_test__');
        request.onerror = () => resolve(null);
        request.onsuccess = () => resolve(request.result);
      });

      if (db) {
        db.close();
        indexedDB.deleteDatabase('__summit_private_test__');
        return false;
      }
    } catch {
      return true;
    }
  }

  return false;
}

// ============================================================================
// Initialization Check
// ============================================================================

/**
 * Check if the environment is ready for session management
 * Returns issues that need to be resolved before proceeding
 */
export function checkEnvironmentReady(): {
  ready: boolean;
  criticalIssues: string[];
  warnings: string[];
} {
  const capabilities = checkBrowserCapabilities();
  const criticalIssues: string[] = [];
  const warnings: string[] = [];

  // Critical: Cookies required for auth
  if (!capabilities.cookies.available) {
    criticalIssues.push(capabilities.cookies.issue || 'Cookies are required');
  }

  // Critical: localStorage required for session persistence
  if (!capabilities.localStorage.available) {
    criticalIssues.push(capabilities.localStorage.issue || 'Local storage is required');
  }

  // Warning: sessionStorage not available
  if (!capabilities.sessionStorage.available) {
    warnings.push('Session storage unavailable - some features may not work optimally');
  }

  // Warning: BroadcastChannel not available
  if (!capabilities.broadcastChannel.available) {
    warnings.push('Multi-tab synchronization may be limited in this browser');
  }

  return {
    ready: criticalIssues.length === 0,
    criticalIssues,
    warnings,
  };
}
