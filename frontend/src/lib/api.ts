/**
 * API Client
 *
 * HTTP client with automatic token refresh on 401 responses
 * and request queuing during token refresh.
 */

import { getTokenRefreshManager, TokenRefreshManager } from './session/TokenRefreshManager';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// ============================================================================
// Types
// ============================================================================

interface FetchOptions extends RequestInit {
  token?: string;
  /** Skip automatic token refresh retry on 401 */
  skipRefresh?: boolean;
}

interface ApiError {
  error: string;
  detail?: string;
}

interface QueuedRequest<T> {
  endpoint: string;
  options: FetchOptions;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

// ============================================================================
// API Client Class
// ============================================================================

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;
  private isRefreshing: boolean = false;
  private requestQueue: QueuedRequest<unknown>[] = [];

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  /**
   * Set the current auth token
   */
  setToken(token: string | null): void {
    this.token = token;
  }

  /**
   * Get the current auth token
   */
  getToken(): string | null {
    return this.token;
  }

  /**
   * Execute an HTTP request with automatic token refresh on 401
   */
  private async request<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
    const { token, skipRefresh, ...fetchOptions } = options;

    // Build headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((fetchOptions.headers as Record<string, string>) || {}),
    };

    const authToken = token || this.token;
    if (authToken) {
      headers['Authorization'] = `Bearer ${authToken}`;
    }

    // Execute request
    const response = await fetch(`${this.baseUrl}${endpoint}`, {
      ...fetchOptions,
      headers,
    });

    // Handle 401 Unauthorized - attempt token refresh and retry
    if (response.status === 401 && !skipRefresh && authToken) {
      return this.handleUnauthorized<T>(endpoint, options);
    }

    // Handle other errors
    if (!response.ok) {
      const error: ApiError = await response.json().catch(() => ({
        error: 'Unknown error',
        detail: response.statusText,
      }));
      throw new Error(error.detail || error.error);
    }

    // Handle empty responses
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      return {} as T;
    }

    return response.json();
  }

  /**
   * Handle 401 Unauthorized response with token refresh and retry
   */
  private async handleUnauthorized<T>(
    endpoint: string,
    options: FetchOptions
  ): Promise<T> {
    // If already refreshing, queue this request
    if (this.isRefreshing) {
      return new Promise<T>((resolve, reject) => {
        this.requestQueue.push({
          endpoint,
          options,
          resolve: resolve as (value: unknown) => void,
          reject,
        });
      });
    }

    // Start refresh
    this.isRefreshing = true;

    try {
      // Attempt token refresh
      const tokenRefreshManager = getTokenRefreshManager();
      const session = await tokenRefreshManager.refreshToken();

      if (session?.access_token) {
        // Update token
        this.token = session.access_token;

        // Retry the original request with new token
        const result = await this.request<T>(endpoint, {
          ...options,
          token: session.access_token,
          skipRefresh: true, // Prevent infinite loop
        });

        // Process queued requests with new token
        this.processQueue(session.access_token);

        return result;
      }

      // No session returned - user needs to re-authenticate
      throw new Error('Session expired. Please sign in again.');
    } catch (error) {
      // Refresh failed - reject all queued requests
      this.rejectQueue(error instanceof Error ? error : new Error(String(error)));
      throw error;
    } finally {
      this.isRefreshing = false;
    }
  }

  /**
   * Process queued requests with new token
   */
  private processQueue(token: string): void {
    const queue = [...this.requestQueue];
    this.requestQueue = [];

    queue.forEach(({ endpoint, options, resolve, reject }) => {
      this.request(endpoint, { ...options, token, skipRefresh: true })
        .then(resolve)
        .catch(reject);
    });
  }

  /**
   * Reject all queued requests with error
   */
  private rejectQueue(error: Error): void {
    const queue = [...this.requestQueue];
    this.requestQueue = [];

    queue.forEach(({ reject }) => {
      reject(error);
    });
  }

  // ==========================================================================
  // HTTP Methods
  // ==========================================================================

  /**
   * GET request
   */
  async get<T>(endpoint: string, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'GET' });
  }

  /**
   * POST request
   */
  async post<T>(endpoint: string, data?: unknown, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * PUT request
   */
  async put<T>(endpoint: string, data?: unknown, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * PATCH request
   */
  async patch<T>(endpoint: string, data?: unknown, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: data ? JSON.stringify(data) : undefined,
    });
  }

  /**
   * DELETE request
   */
  async delete<T>(endpoint: string, options?: FetchOptions): Promise<T> {
    return this.request<T>(endpoint, { ...options, method: 'DELETE' });
  }
}

// ============================================================================
// Singleton Instance
// ============================================================================

export const api = new ApiClient(API_URL);

// ============================================================================
// API Endpoints
// ============================================================================

export const endpoints = {
  // Auth
  auth: {
    google: '/api/auth/google',
    googleRedirect: '/api/auth/google/redirect',
    callback: '/api/auth/callback',
    logout: '/api/auth/logout',
    me: '/api/auth/me',
  },
  // Briefing
  briefing: {
    today: '/api/briefing/today',
    refresh: '/api/briefing/refresh',
  },
  // Emails
  emails: {
    list: '/api/emails',
    detail: (id: string) => `/api/emails/${id}`,
    categorize: (id: string) => `/api/emails/${id}/categorize`,
    draft: '/api/emails/draft',
  },
  // Tasks
  tasks: {
    list: '/api/tasks',
    create: '/api/tasks',
    detail: (id: string) => `/api/tasks/${id}`,
    delegate: (id: string) => `/api/tasks/${id}/delegate`,
    timeBlock: (id: string) => `/api/tasks/${id}/time-block`,
  },
  // Calendar
  calendar: {
    events: '/api/calendar/events',
    today: '/api/calendar/today',
    meeting: (id: string) => `/api/calendar/meetings/${id}`,
    conflicts: '/api/calendar/conflicts',
    sync: '/api/calendar/sync',
  },
};
