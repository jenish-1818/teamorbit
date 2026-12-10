import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { commentsCol, tasksCol, activityLogsCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { createNotifications } from "@/lib/notifications/create-notification";
import { pushToWorkspace } from "@/lib/sse-clients";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

type Params = { params: Promise<{ taskId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { taskId } = await params;
  const col = await commentsCol();
  const comments = await col
    .find({ taskId, isDeleted: false })
    .sort({ createdAt: 1 })
    .toArray();

  return NextResponse.json(comments);
}

export async function POST(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { taskId } = await params;

  // Validate task exists
  const taskCol = await tasksCol();
  const task = await taskCol.findOne({ _id: taskId });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (task.workspaceId && task.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, task.workspaceId, task.spaceId, "view"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  const body = await req.json();
  const { content, parentId } = body;

  if (!content?.trim())
    return NextResponse.json({ error: "Comment content is required" }, { status: 400 });

  const now = new Date();
  const commentId = randomUUID();

  const comment = {
    _id: commentId,
    taskId,
    workspaceId: task.workspaceId || "",
    authorId: session.user.id,
    content: content.trim(),
    reactions: [],
    parentId: parentId || null,
    isDeleted: false,
    createdAt: now,
    updatedAt: now,
  };

  const col = await commentsCol();
  await col.insertOne(comment as Parameters<typeof col.insertOne>[0]);

  // Activity log
  if (task.workspaceId) {
    const actLogs = await activityLogsCol();
    await actLogs.insertOne({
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
        body: content.slice(0, 200),
      });
    }

    pushToWorkspace(task.workspaceId, {
      type: "data_changed",
      payload: { entity: "comment", taskId, id: commentId },
    });
  }

  return NextResponse.json(comment, { status: 201 });
}
