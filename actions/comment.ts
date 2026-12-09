"use server";

import { auth } from "@/lib/auth";
import { commentsCol, tasksCol, activityLogsCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { createNotifications } from "@/lib/notifications/create-notification";
import { pushToWorkspace } from "@/lib/sse-clients";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

export async function createCommentAction(
  taskId: string,
  content: string,
  parentId?: string
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const tCol = await tasksCol();
  const task = await tCol.findOne({ _id: taskId });
  if (!task) throw new Error("Task not found");

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id,
    task.workspaceId,
    task.spaceId,
    "view"
  );
  if (!perm.allowed) throw new Error("Permission denied");

  const trimmed = content.trim();
  if (!trimmed) throw new Error("Comment content cannot be empty");

  const now = new Date();
  const commentId = randomUUID();

  const comment = {
    _id: commentId,
    taskId,
    workspaceId: task.workspaceId,
    authorId: session.user.id,
    content: trimmed,
    reactions: [],
    parentId: parentId || null,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };

  const cCol = await commentsCol();
  await cCol.insertOne(comment as any);

  // Activity log
  const actCol = await activityLogsCol();
  await actCol.insertOne({
    _id: randomUUID(),
    workspaceId: task.workspaceId,
    entityType: "task",
    entityId: taskId,
    actorId: session.user.id,
    trigger: "comment_added",
    newValue: { commentId },
    createdAt: now,
  });

  // Notify watchers
  if (task.watcherIds?.length > 0) {
    void createNotifications({
      workspaceId: task.workspaceId,
      actorId: session.user.id,
      recipientIds: task.watcherIds,
      triggerType: "comment_added",
      entityType: "comment",
      entityId: commentId,
      title: `${session.user.name || "Someone"} commented on "${task.title}"`,
      body: trimmed.slice(0, 200),
    });
  }

  pushToWorkspace(task.workspaceId, {
    type: "comment_added",
    payload: { taskId, commentId },
  });

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true, comment };
}

export async function addReactionAction(commentId: string, emoji: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const cCol = await commentsCol();
  const comment = await cCol.findOne({ _id: commentId });
  if (!comment) throw new Error("Comment not found");

  const userId = session.user.id;
  const existingReaction = comment.reactions?.find((r) => r.emoji === emoji);

  if (existingReaction) {
    const hasUser = existingReaction.userIds.includes(userId);
    if (hasUser) {
      // Toggle off
      await cCol.updateOne(
        { _id: commentId, "reactions.emoji": emoji },
        { $pull: { "reactions.$.userIds": userId } }
      );
    } else {
      // Add user
      await cCol.updateOne(
        { _id: commentId, "reactions.emoji": emoji },
        { $push: { "reactions.$.userIds": userId } }
      );
    }
  } else {
    // New reaction
    await cCol.updateOne(
      { _id: commentId },
      { $push: { reactions: { emoji, userIds: [userId] } as any } }
    );
  }

  return { success: true };
}

export async function deleteCommentAction(commentId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const cCol = await commentsCol();
  const comment = await cCol.findOne({ _id: commentId });
  if (!comment) throw new Error("Comment not found");

  if (comment.authorId !== session.user.id) {
    throw new Error("You can only delete your own comments");
  }

  await cCol.updateOne(
    { _id: commentId },
    { $set: { isDeleted: true, updatedAt: new Date() } }
  );

  return { success: true };
}
