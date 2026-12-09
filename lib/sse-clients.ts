/**
 * In-memory SSE client registry for real-time notifications.
 *
 * NOTE: This is a single-process in-memory store. For multi-instance
 * deployments, replace with Redis pub/sub or use MongoDB Change Streams
 * as documented in SYSTEM_WORKFLOWS_AND_MONGODB_SPEC.md §6.5.
 */

export interface SSEController {
  enqueue: (data: string) => void;
  close: () => void;
}

// userId → Set of active SSE controllers (supports multiple tabs/windows)
const clients = new Map<string, Set<SSEController>>();

// workspaceId → Set of userIds (for workspace-wide broadcasts)
const workspaceMembers = new Map<string, Set<string>>();

export function registerClient(
  userId: string,
  workspaceId: string,
  controller: SSEController
): void {
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId)!.add(controller);

  if (!workspaceMembers.has(workspaceId))
    workspaceMembers.set(workspaceId, new Set());
  workspaceMembers.get(workspaceId)!.add(userId);
}

export function unregisterClient(
  userId: string,
  workspaceId: string,
  controller: SSEController
): void {
  const userControllers = clients.get(userId);
  if (userControllers) {
    userControllers.delete(controller);
    if (userControllers.size === 0) {
      clients.delete(userId);
      // Remove from workspace member set if no more connections
      workspaceMembers.get(workspaceId)?.delete(userId);
    }
  }
}

/** Push a server-sent event to a specific user (all their open tabs). */
export function pushToUser(
  userId: string,
  event: { type: string; payload?: unknown }
): void {
  const userControllers = clients.get(userId);
  if (!userControllers || userControllers.size === 0) return;

  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const controller of userControllers) {
    try {
      controller.enqueue(data);
    } catch {
      // Client disconnected mid-push — ignore
    }
  }
}

/** Broadcast a server-sent event to ALL connected members of a workspace. */
export function pushToWorkspace(
  workspaceId: string,
  event: { type: string; payload?: unknown }
): void {
  const userIds = workspaceMembers.get(workspaceId);
  if (!userIds || userIds.size === 0) return;

  for (const userId of userIds) {
    pushToUser(userId, event);
  }
}

/** Returns the count of active SSE connections. */
export function getClientCount(): number {
  let count = 0;
  for (const controllers of clients.values()) {
    count += controllers.size;
  }
  return count;
}
