import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { tasksCol, commentsCol, activityLogsCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { pushToWorkspace } from "@/lib/sse-clients";

type Params = { params: Promise<{ taskId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { taskId } = await params;
  const col = await tasksCol();
  const task = await col.findOne({ _id: taskId });

  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (task.workspaceId && task.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, task.workspaceId, task.spaceId, "view"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  // Fetch comments and activity logs
  const [comments, activityLogs] = await Promise.all([
    (await commentsCol()).find({ taskId, isDeleted: false }).sort({ createdAt: 1 }).toArray(),
    (await activityLogsCol()).find({ entityId: taskId }).sort({ createdAt: -1 }).limit(50).toArray(),
  ]);

  return NextResponse.json({ ...task, comments, activityLogs });
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { taskId } = await params;
  const col = await tasksCol();
  const task = await col.findOne({ _id: taskId });

  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (task.workspaceId && task.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, task.workspaceId, task.spaceId, "edit"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  const body = await req.json();
  const now = new Date();

  await col.updateOne({ _id: taskId }, { $set: { ...body, updatedAt: now } });

  // Activity log
  if (task.workspaceId) {
    const actLogs = await activityLogsCol();
    await actLogs.insertOne({
      _id: randomUUID(),
      workspaceId: task.workspaceId,
      entityType: "task",
      entityId: taskId,
      actorId: session.user.id,
      trigger: body.statusId ? "status_changed" : "task_updated",
      previousValue: body.statusId ? task.statusId : undefined,
      newValue: body,
      createdAt: now,
    });

    pushToWorkspace(task.workspaceId, { type: "data_changed", payload: { entity: "task", id: taskId } });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { taskId } = await params;
  const col = await tasksCol();
  const task = await col.findOne({ _id: taskId });

  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (task.workspaceId && task.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, task.workspaceId, task.spaceId, "full_access"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  await col.updateOne({ _id: taskId }, { $set: { isArchived: true, updatedAt: new Date() } });

  if (task.workspaceId) {
    pushToWorkspace(task.workspaceId, { type: "data_changed", payload: { entity: "task", id: taskId } });
  }

  return NextResponse.json({ success: true });
}
