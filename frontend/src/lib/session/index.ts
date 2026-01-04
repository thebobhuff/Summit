/**
 * Session Management Module
 *
 * Exports all session-related utilities, types, and managers.
 */

// Types and constants
export * from './types';

// Error types
export * from './errors';

// Cookie utilities
export * from './cookies';

// Storage utilities
export * from './storage';

// Broadcast utilities
export * from './broadcast';

// Session manager
export { SessionManager, getSessionManager, resetSessionManager } from './SessionManager';

// Token refresh manager
export { TokenRefreshManager, getTokenRefreshManager, resetTokenRefreshManager } from './TokenRefreshManager';

// Tab sync manager
export { TabSyncManager, getTabSyncManager, resetTabSyncManager } from './TabSyncManager';

// Draft preservation service
export { DraftPreservationService, getDraftPreservationService, resetDraftPreservationService } from './DraftPreservationService';

// Detection utilities
export * from './detection';
