'use client';

/**
 * useSessionStatus Hook
 *
 * React hook for monitoring session health and status.
 * Provides real-time session state updates and health checks.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getSessionManager,
  type SessionManager,
} from '@/lib/session/SessionManager';
import type {
  SessionStatus,
  SessionHealth,
} from '@/lib/session/types';

// ============================================================================
// Hook Return Type
// ============================================================================

export interface UseSessionStatusReturn {
  /** Current session status */
  status: SessionStatus;
  /** Comprehensive session health information */
  health: SessionHealth;
  /** Whether session is currently active and valid */
  isActive: boolean;
  /** Whether session is being refreshed */
  isRefreshing: boolean;
  /** Whether session has expired */
  isExpired: boolean;
  /** Whether session needs refresh soon */
  needsRefresh: boolean;
  /** Time until session expires (in seconds), null if no session */
  expiresInSeconds: number | null;
  /** Force a health check update */
  checkHealth: () => void;
}

// ============================================================================
// Hook Configuration
// ============================================================================

interface UseSessionStatusOptions {
  /** How often to check session health (ms). Default: 30000 (30s) */
  checkInterval?: number;
  /** Whether to automatically check health on mount. Default: true */
  autoCheck?: boolean;
}

const DEFAULT_OPTIONS: UseSessionStatusOptions = {
  checkInterval: 30000, // 30 seconds
  autoCheck: true,
};

// ============================================================================
// Hook Implementation
// ============================================================================

/**
 * Hook for monitoring session status and health
 */
export function useSessionStatus(
  options: UseSessionStatusOptions = {}
): UseSessionStatusReturn {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  // Get session manager instance
  const sessionManagerRef = useRef<SessionManager | null>(null);

  // State
  const [status, setStatus] = useState<SessionStatus>('none');
  const [health, setHealth] = useState<SessionHealth>({
    status: 'none',
    isValid: false,
    expiresIn: null,
    needsRefresh: false,
    error: null,
  });

  /**
   * Update health state from session manager
   */
  const updateHealth = useCallback(() => {
    if (sessionManagerRef.current) {
      const newHealth = sessionManagerRef.current.getSessionHealth();
      setHealth(newHealth);
      setStatus(sessionManagerRef.current.getStatus());
    }
  }, []);

  /**
   * Initialize session manager and subscribe to updates
   */
  useEffect(() => {
    // Get or create session manager
    sessionManagerRef.current = getSessionManager();

    // Initial status
    setStatus(sessionManagerRef.current.getStatus());

    // Subscribe to status changes
    const unsubscribe = sessionManagerRef.current.onStatusChange((newStatus) => {
      setStatus(newStatus);
      updateHealth();
    });

    // Initial health check if enabled
    if (opts.autoCheck) {
      updateHealth();
    }

    return () => {
      unsubscribe();
    };
  }, [opts.autoCheck, updateHealth]);

  /**
   * Set up periodic health checks
   */
  useEffect(() => {
    if (opts.checkInterval && opts.checkInterval > 0) {
      const intervalId = setInterval(updateHealth, opts.checkInterval);
      return () => clearInterval(intervalId);
    }
  }, [opts.checkInterval, updateHealth]);

  // Derived values
  const isActive = status === 'active' && health.isValid;
  const isRefreshing = status === 'refreshing';
  const isExpired = status === 'expired' || (!health.isValid && health.expiresIn !== null);
  const needsRefresh = health.needsRefresh;
  const expiresInSeconds = health.expiresIn !== null
    ? Math.max(0, Math.floor(health.expiresIn / 1000))
    : null;

  return {
    status,
    health,
    isActive,
    isRefreshing,
    isExpired,
    needsRefresh,
    expiresInSeconds,
    checkHealth: updateHealth,
  };
}

// ============================================================================
// Utility Hooks
// ============================================================================

/**
 * Simple hook that just returns whether user is authenticated
 */
export function useIsAuthenticated(): boolean {
  const { isActive } = useSessionStatus({ checkInterval: 60000 });
  return isActive;
}

/**
 * Hook that returns session expiration countdown
 */
export function useSessionExpiry(): {
  expiresInSeconds: number | null;
  isExpiringSoon: boolean;
  isExpired: boolean;
} {
  const { expiresInSeconds, needsRefresh, isExpired } = useSessionStatus({
    checkInterval: 1000, // Check every second for countdown
  });

  return {
    expiresInSeconds,
    isExpiringSoon: needsRefresh,
    isExpired,
  };
}

/**
 * Hook that triggers callback when session status changes
 */
export function useOnSessionChange(
  callback: (status: SessionStatus) => void
): void {
  const { status } = useSessionStatus();
  const previousStatusRef = useRef<SessionStatus>(status);

  useEffect(() => {
    if (status !== previousStatusRef.current) {
      callback(status);
      previousStatusRef.current = status;
    }
  }, [status, callback]);
}

export default useSessionStatus;
