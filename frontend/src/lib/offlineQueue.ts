/**
 * Offline action queue for Summit PWA.
 * Stores actions when offline and replays them when back online.
 */

export type ActionType = 'CREATE' | 'UPDATE' | 'DELETE' | 'SYNC';

export interface QueuedAction {
  id: string;
  type: ActionType;
  endpoint: string;
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  payload?: any;
  timestamp: number;
  retryCount: number;
  maxRetries: number;
}

const QUEUE_KEY = 'summit_offline_queue';
const MAX_RETRIES = 3;

/**
 * Get all queued actions from storage.
 */
export function getQueue(): QueuedAction[] {
  if (typeof window === 'undefined') return [];

  try {
    const stored = localStorage.getItem(QUEUE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

/**
 * Save the queue to storage.
 */
function saveQueue(queue: QueuedAction[]): void {
  if (typeof window === 'undefined') return;

  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch (error) {
    console.error('Failed to save offline queue:', error);
  }
}

/**
 * Add an action to the offline queue.
 */
export function enqueue(action: Omit<QueuedAction, 'id' | 'timestamp' | 'retryCount' | 'maxRetries'>): string {
  const id = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const queuedAction: QueuedAction = {
    ...action,
    id,
    timestamp: Date.now(),
    retryCount: 0,
    maxRetries: MAX_RETRIES,
  };

  const queue = getQueue();
  queue.push(queuedAction);
  saveQueue(queue);

  return id;
}

/**
 * Remove an action from the queue.
 */
export function dequeue(id: string): boolean {
  const queue = getQueue();
  const index = queue.findIndex((a) => a.id === id);

  if (index === -1) return false;

  queue.splice(index, 1);
  saveQueue(queue);
  return true;
}

/**
 * Mark an action as failed (increment retry count).
 */
export function markFailed(id: string): boolean {
  const queue = getQueue();
  const action = queue.find((a) => a.id === id);

  if (!action) return false;

  action.retryCount++;
  if (action.retryCount >= action.maxRetries) {
    // Remove from queue after max retries
    return dequeue(id);
  }

  saveQueue(queue);
  return true;
}

/**
 * Clear all queued actions.
 */
export function clearQueue(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(QUEUE_KEY);
}

/**
 * Get the number of pending actions.
 */
export function getPendingCount(): number {
  return getQueue().length;
}

/**
 * Process the offline queue by replaying actions.
 */
export async function processQueue(
  executor: (action: QueuedAction) => Promise<boolean>
): Promise<{ success: number; failed: number }> {
  const queue = getQueue();
  let success = 0;
  let failed = 0;

  // Sort by timestamp (oldest first)
  const sortedQueue = [...queue].sort((a, b) => a.timestamp - b.timestamp);

  for (const action of sortedQueue) {
    try {
      const result = await executor(action);
      if (result) {
        dequeue(action.id);
        success++;
      } else {
        markFailed(action.id);
        failed++;
      }
    } catch (error) {
      console.error(`Failed to process action ${action.id}:`, error);
      markFailed(action.id);
      failed++;
    }
  }

  return { success, failed };
}

/**
 * Create an offline-aware fetch wrapper.
 */
export function createOfflineFetch(baseUrl: string) {
  return async function offlineFetch(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const method = (options.method || 'GET').toUpperCase() as QueuedAction['method'];
    const isModifying = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method);

    // If online, try the request directly
    if (navigator.onLine) {
      try {
        const response = await fetch(`${baseUrl}${endpoint}`, options);
        return response;
      } catch (error) {
        // If the request fails and it's a modifying action, queue it
        if (isModifying) {
          enqueue({
            type: method === 'DELETE' ? 'DELETE' : method === 'POST' ? 'CREATE' : 'UPDATE',
            endpoint,
            method: method as QueuedAction['method'],
            payload: options.body ? JSON.parse(options.body as string) : undefined,
          });
        }
        throw error;
      }
    }

    // If offline and it's a modifying action, queue it
    if (isModifying) {
      enqueue({
        type: method === 'DELETE' ? 'DELETE' : method === 'POST' ? 'CREATE' : 'UPDATE',
        endpoint,
        method: method as QueuedAction['method'],
        payload: options.body ? JSON.parse(options.body as string) : undefined,
      });

      // Return a fake successful response for optimistic UI updates
      return new Response(JSON.stringify({ queued: true, offline: true }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // For GET requests while offline, throw an error
    throw new Error('No network connection');
  };
}

/**
 * React hook for offline queue status.
 */
export function useOfflineQueue() {
  const pendingCount = getPendingCount();
  const hasPending = pendingCount > 0;

  return {
    pendingCount,
    hasPending,
    clearQueue,
    getQueue,
  };
}
