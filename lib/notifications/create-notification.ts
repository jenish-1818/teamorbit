/**
 * Fire-and-forget notification fan-out pipeline.
 *
 * Handles:
 * - No self-notifications (actorId filtered out)
 * - Deduplication (assignee + watcher = 1 notification)
 * - Mute suppression (MutedEntity check)
 * - Persists Notification records with 90-day TTL
 * - Pushes SSE events to connected clients
 */

import { randomUUID } from "crypto";
import { notificationsCol, mutedEntitiesCol } from "../db/collections";
import { pushToUser } from "../sse-clients";
import type { NotificationTrigger } from "../db/models";

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

export interface CreateNotificationsInput {
  workspaceId: string;
  actorId: string;
  recipientIds?: string[];
  recipientId?: string;
  triggerType: NotificationTrigger;
  entityType: "task" | "comment" | "space" | "workspace" | "sprint";
  entityId: string;
  title: string;
  body?: string;
}

export async function createNotification(input: CreateNotificationsInput): Promise<void> {
  const recipientIds = input.recipientIds || (input.recipientId ? [input.recipientId] : []);
  return createNotifications({ ...input, recipientIds });
}

export async function createNotifications(
  input: CreateNotificationsInput
): Promise<void> {
  const {
    workspaceId,
    actorId,
    recipientIds,
    triggerType,
    entityType,
    entityId,
    title,
    body,
  } = input;

  // 1. Deduplicate and remove the actor (no self-notifications)
  const uniqueRecipients = [...new Set(recipientIds)].filter(
    (id) => id !== actorId
  );

  if (uniqueRecipients.length === 0) return;

  // 2. Filter out muted entities
  const mutedCol = await mutedEntitiesCol();
  const mutedDocs = await mutedCol
    .find({
      userId: { $in: uniqueRecipients },
      entityType,
      entityId,
    })
    .project({ userId: 1 })
    .toArray();

  const mutedUserIds = new Set(mutedDocs.map((d) => d.userId));
  const filteredRecipients = uniqueRecipients.filter(
    (id) => !mutedUserIds.has(id)
  );

  if (filteredRecipients.length === 0) return;

  // 3. Persist notification records
  const now = new Date();
  const expiresAt = new Date(now.getTime() + NINETY_DAYS_MS);

  const notifCol = await notificationsCol();
  const docs = filteredRecipients.map((recipientId) => ({
    _id: randomUUID(),
    workspaceId,
    recipientId,
    actorId,
    triggerType,
    entityType,
    entityId,
    title,
    body,
    isRead: false,
    createdAt: now,
    expiresAt,
  }));

  await notifCol.insertMany(docs);

  // 4. Push SSE events to connected clients (non-blocking)
  for (const doc of docs) {
    pushToUser(doc.recipientId, {
      type: "notification",
      payload: { ...doc },
    });
  }
}
