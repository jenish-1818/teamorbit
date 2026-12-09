/**
 * Ensure all MongoDB indexes exist.
 * Call this on app startup or run as a migration script.
 * Safe to run repeatedly (createIndex is idempotent).
 */
import { getDb } from "./collections";

export async function ensureIndexes() {
  const db = await getDb();

  // ─── workspaces ─────────────────────────────────────────────────────────────
  await db.collection("workspaces").createIndexes([
    { key: { slug: 1 }, unique: true },
    { key: { "members.userId": 1 } },
    { key: { "members.inviteToken": 1 }, sparse: true },
    { key: { "inviteLinks.code": 1 }, sparse: true },
  ]);

  // ─── spaces ──────────────────────────────────────────────────────────────────
  await db.collection("spaces").createIndexes([
    { key: { workspaceId: 1, isArchived: 1 } },
    { key: { "members.userId": 1 } },
  ]);

  // ─── tasks ───────────────────────────────────────────────────────────────────
  await db.collection("tasks").createIndexes([
    { key: { workspaceId: 1, listId: 1, isArchived: 1 } },
    { key: { workspaceId: 1, spaceId: 1, isArchived: 1 } },
    { key: { workspaceId: 1, sprintId: 1 } },
    { key: { assigneeIds: 1, dueDateEnd: 1 } },
    { key: { workspaceId: 1, seqNumber: 1 } },
    {
      key: { title: "text", description: "text" },
      weights: { title: 10, description: 5 },
      name: "task_text_search",
    },
  ]);

  // ─── comments ─────────────────────────────────────────────────────────────────
  await db.collection("comments").createIndexes([
    { key: { taskId: 1, createdAt: 1 } },
  ]);

  // ─── activity_logs ────────────────────────────────────────────────────────────
  await db.collection("activity_logs").createIndexes([
    { key: { entityId: 1, createdAt: -1 } },
    { key: { workspaceId: 1, createdAt: -1 } },
  ]);

  // ─── notifications ────────────────────────────────────────────────────────────
  await db.collection("notifications").createIndexes([
    { key: { recipientId: 1, isRead: 1, createdAt: -1 } },
    // TTL index — MongoDB auto-deletes docs when expiresAt is reached
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ]);

  // ─── sprints ──────────────────────────────────────────────────────────────────
  await db.collection("sprints").createIndexes([
    { key: { workspaceId: 1, spaceId: 1, status: 1 } },
  ]);

  // ─── push_subscriptions ───────────────────────────────────────────────────────
  await db.collection("push_subscriptions").createIndexes([
    { key: { userId: 1 } },
    { key: { endpoint: 1 }, unique: true },
  ]);

  // ─── muted_entities ───────────────────────────────────────────────────────────
  await db.collection("muted_entities").createIndexes([
    { key: { userId: 1, entityId: 1 }, unique: true },
  ]);
}
