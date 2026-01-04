'use client';

import { createContext, useContext, useEffect, useState, useCallback, useRef, ReactNode } from 'react';
import { User, Session, AuthChangeEvent } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/lib/supabase';
import { api } from '@/lib/api';
import {
  getSessionManager,
  getTokenRefreshManager,
  getTabSyncManager,
  getDraftPreservationService,
  clearAllSessionStorage,
  getSessionIndicator,
  getRememberMe,
  checkEnvironmentReady,
  type SessionManager,
  type SessionStatus,
  type TokenRefreshManager,
  type TabSyncManager,
  type DraftPreservationService,
  type DraftBackup,
} from '@/lib/session';

// ============================================================================
// Types
// ============================================================================

interface AuthContextType {
  /** Current authenticated user */
  user: User | null;
  /** Current session */
  session: Session | null;
  /** Whether auth state is being loaded */
  loading: boolean;
  /** Current session status */
  sessionStatus: SessionStatus;
  /** Whether the re-auth modal should be shown */
  showReauthModal: boolean;
  /** Set re-auth modal visibility */
  setShowReauthModal: (show: boolean) => void;
  /** Recovered drafts after re-authentication */
  recoveredDrafts: DraftBackup[];
  /** Clear recovered drafts */
  clearRecoveredDrafts: () => void;
  /** Whether cookies are disabled */
  cookiesDisabled: boolean;
  /** Critical issues preventing auth from working */
  criticalIssues: string[];
  /** Initiate Google OAuth sign-in */
  signInWithGoogle: () => Promise<void>;
  /** Sign out and clear session */
  signOut: () => Promise<void>;
  /** Check if user is authenticated */
  isAuthenticated: boolean;
}

// ============================================================================
// Context
// ============================================================================

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// ============================================================================
// Provider Component
// ============================================================================

export function AuthProvider({ children }: { children: ReactNode }) {
  // State
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('none');
  const [showReauthModal, setShowReauthModal] = useState(false);
  const [recoveredDrafts, setRecoveredDrafts] = useState<DraftBackup[]>([]);
  const [cookiesDisabled, setCookiesDisabled] = useState(false);
  const [criticalIssues, setCriticalIssues] = useState<string[]>([]);

  // Refs
  const sessionManagerRef = useRef<SessionManager | null>(null);
  const tokenRefreshManagerRef = useRef<TokenRefreshManager | null>(null);
  const tabSyncManagerRef = useRef<TabSyncManager | null>(null);
  const draftServiceRef = useRef<DraftPreservationService | null>(null);
  const isInitializedRef = useRef(false);
  const hadSessionRef = useRef(false);

  /**
   * Update session state and sync with SessionManager
   */
  const updateSessionState = useCallback((newSession: Session | null, newUser: User | null) => {
    setSession(newSession);
    setUser(newUser);

    // Update API client token
    if (newSession?.access_token) {
      api.setToken(newSession.access_token);
    } else {
      api.setToken(null);
    }

    // Sync with SessionManager
    if (sessionManagerRef.current) {
      sessionManagerRef.current.updateSession(newSession, newUser);
    }

    // Sync with TokenRefreshManager
    if (tokenRefreshManagerRef.current) {
      tokenRefreshManagerRef.current.setSession(newSession);
    }
  }, []);

  /**
   * Initialize auth state
   */
  useEffect(() => {
    // Prevent double initialization in React Strict Mode
    if (isInitializedRef.current) return;
    isInitializedRef.current = true;

    const initializeAuth = async () => {
      // Check environment capabilities first
      const envCheck = checkEnvironmentReady();
      if (!envCheck.ready) {
        console.error('[AuthProvider] Environment not ready:', envCheck.criticalIssues);
        setCookiesDisabled(envCheck.criticalIssues.some(issue =>
          issue.toLowerCase().includes('cookie')
        ));
        setCriticalIssues(envCheck.criticalIssues);
        setLoading(false);
        return;
      }

      // Log any warnings
      if (envCheck.warnings.length > 0) {
        console.warn('[AuthProvider] Environment warnings:', envCheck.warnings);
      }

      const supabase = getSupabaseClient();

      // Initialize SessionManager
      sessionManagerRef.current = getSessionManager();
      try {
        await sessionManagerRef.current.initialize();

        // Apply Remember Me preference to SessionManager
        const rememberMe = getRememberMe();
        sessionManagerRef.current.setPersistenceMode(rememberMe ? 'persistent' : 'session-only');
      } catch (error) {
        console.error('Failed to initialize session manager:', error);
      }

      // Initialize TokenRefreshManager
      tokenRefreshManagerRef.current = getTokenRefreshManager();

      // Set up token refresh callback
      tokenRefreshManagerRef.current.onRefresh((refreshedSession) => {
        if (refreshedSession) {
          console.log('[AuthProvider] Token refreshed via TokenRefreshManager');
          updateSessionState(refreshedSession, refreshedSession.user);
        }
      });

      // Initialize DraftPreservationService
      draftServiceRef.current = getDraftPreservationService();

      // Initialize TabSyncManager for cross-tab synchronization
      tabSyncManagerRef.current = getTabSyncManager();
      tabSyncManagerRef.current.initialize();

      // Handle sign-out from other tabs
      tabSyncManagerRef.current.onSignOut((reason) => {
        console.log('[AuthProvider] Received sign-out from another tab:', reason);
        setSession(null);
        setUser(null);
        api.setToken(null);
        clearAllSessionStorage();
      });

      // Handle sign-in from other tabs
      tabSyncManagerRef.current.onSignIn(async (userId) => {
        console.log('[AuthProvider] Received sign-in from another tab:', userId);
        // Refresh session from Supabase to get the new session
        const { data: { session: newSession } } = await supabase.auth.getSession();
        if (newSession) {
          updateSessionState(newSession, newSession.user);
        }
      });

      // Handle visibility change - sync session when tab becomes visible
      tabSyncManagerRef.current.onVisibilityChange(async (isVisible) => {
        if (isVisible) {
          console.log('[AuthProvider] Tab became visible, checking session...');
          const { data: { session: currentSession } } = await supabase.auth.getSession();
          if (currentSession) {
            updateSessionState(currentSession, currentSession.user);
          } else if (session) {
            // Session was invalidated while tab was hidden
            console.log('[AuthProvider] Session invalidated while tab was hidden');
            setSession(null);
            setUser(null);
            api.setToken(null);
          }
        }
      });

      // Subscribe to SessionManager status changes
      const unsubscribeStatus = sessionManagerRef.current.onStatusChange((status) => {
        setSessionStatus(status);

        // Handle session expiration - show re-auth modal
        if (status === 'expired' && hadSessionRef.current) {
          console.log('[AuthProvider] Session expired, triggering draft preservation and showing re-auth modal');

          // Preserve any drafts
          if (draftServiceRef.current) {
            draftServiceRef.current.handleSessionExpiration();
          }

          // Show re-authentication modal
          setShowReauthModal(true);
        }

        // Handle sign-out from other tabs
        if (status === 'none' && session !== null) {
          setSession(null);
          setUser(null);
          api.setToken(null);
        }
      });

      // Check for existing session indicator (quick check before Supabase call)
      const indicator = getSessionIndicator();
      if (indicator?.hasSession) {
        // Session likely exists, Supabase will confirm
        console.log('[AuthProvider] Session indicator found, restoring session...');
      }

      // Get initial session from Supabase
      try {
        const { data: { session: initialSession } } = await supabase.auth.getSession();
        updateSessionState(initialSession, initialSession?.user ?? null);

        // Track if user has a session for expiration detection
        if (initialSession) {
          hadSessionRef.current = true;
        }

        setLoading(false);
      } catch (error) {
        console.error('[AuthProvider] Error getting initial session:', error);
        setLoading(false);
      }

      // Listen for auth changes
      const { data: { subscription } } = supabase.auth.onAuthStateChange(
        (event: AuthChangeEvent, newSession: Session | null) => {
          console.log('[AuthProvider] Auth state changed:', event);

          updateSessionState(newSession, newSession?.user ?? null);

          // Handle specific events
          switch (event) {
            case 'SIGNED_IN':
              console.log('[AuthProvider] User signed in');
              hadSessionRef.current = true;

              // Check for and recover preserved drafts
              if (draftServiceRef.current) {
                const recovered = draftServiceRef.current.handleReauthentication(false);
                if (recovered.count > 0) {
                  console.log('[AuthProvider] Recovered drafts:', recovered.count);
                  setRecoveredDrafts(recovered.drafts);
                }
              }

              // Close re-auth modal if open
              setShowReauthModal(false);
              break;
            case 'SIGNED_OUT':
              console.log('[AuthProvider] User signed out');
              hadSessionRef.current = false;
              break;
            case 'TOKEN_REFRESHED':
              console.log('[AuthProvider] Token refreshed');
              break;
            case 'USER_UPDATED':
              console.log('[AuthProvider] User updated');
              break;
          }

          setLoading(false);
        }
      );

      // Cleanup
      return () => {
        subscription.unsubscribe();
        unsubscribeStatus();
      };
    };

    const cleanup = initializeAuth();

    return () => {
      cleanup.then((cleanupFn) => cleanupFn?.());
    };
  }, [updateSessionState, session]);

  /**
   * Sign in with Google OAuth
   */
  const signInWithGoogle = useCallback(async () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
    // Redirect to backend OAuth endpoint
    window.location.href = `${apiUrl}/api/auth/google/redirect`;
  }, []);

  /**
   * Sign out and clear all session data
   */
  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();

    try {
      // Broadcast sign-out to other tabs first
      if (tabSyncManagerRef.current) {
        tabSyncManagerRef.current.broadcastSignOut('user_action');
      }

      // Clear session in SessionManager
      if (sessionManagerRef.current) {
        sessionManagerRef.current.clearSession('user_action');
      }

      // Sign out from Supabase
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('[AuthProvider] Error signing out:', error);
        throw error;
      }

      // Clear API token
      api.setToken(null);

      // Clear local state
      setSession(null);
      setUser(null);

      // Clear all session storage as final cleanup
      clearAllSessionStorage();

      console.log('[AuthProvider] Sign out complete');
    } catch (error) {
      console.error('[AuthProvider] Sign out failed:', error);
      // Still clear local state even if Supabase call fails
      setSession(null);
      setUser(null);
      api.setToken(null);
      clearAllSessionStorage();
      throw error;
    }
  }, []);

  /**
   * Clear recovered drafts (after user has seen/handled them)
   */
  const clearRecoveredDrafts = useCallback(() => {
    setRecoveredDrafts([]);
    if (draftServiceRef.current) {
      draftServiceRef.current.clearAllDrafts();
    }
  }, []);

  // Derived state
  const isAuthenticated = session !== null && user !== null;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        sessionStatus,
        showReauthModal,
        setShowReauthModal,
        recoveredDrafts,
        clearRecoveredDrafts,
        cookiesDisabled,
        criticalIssues,
        signInWithGoogle,
        signOut,
        isAuthenticated,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ============================================================================
// Hook
// ============================================================================

/**
 * Hook to access auth context
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
