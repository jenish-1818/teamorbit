"use server";

import { auth } from "@/lib/auth";
import { tasksCol, workspacesCol, activityLogsCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { createNotifications } from "@/lib/notifications/create-notification";
import { pushToWorkspace } from "@/lib/sse-clients";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import type { TaskPriority } from "@/lib/db/models";

export async function createTaskAction(data: {
  workspaceId: string;
  spaceId: string;
  listId: string;
  title: string;
  description?: string;
  statusId?: string;
  priority?: TaskPriority;
  assigneeIds?: string[];
  dueDate?: string;
  startDate?: string;
  storyPoints?: number;
  sprintId?: string;
  tags?: string[];
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id,
    data.workspaceId,
    data.spaceId,
    "edit"
  );
  if (!perm.allowed) throw new Error("Edit permission required to create tasks");

  const title = data.title.trim();
  if (!title) throw new Error("Task title is required");

  // Atomic seqNumber increment
  const wsCol = await workspacesCol();
  const updatedWs = await wsCol.findOneAndUpdate(
    { _id: data.workspaceId },
    { $inc: { taskSeq: 1 }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" }
  );
  const seqNumber = updatedWs?.taskSeq ?? 1;

  const now = new Date();
  const taskId = randomUUID();
  const initialAssignees = data.assigneeIds || [];
  const watcherIds = Array.from(new Set([session.user.id, ...initialAssignees]));

  const task = {
    _id: taskId,
    workspaceId: data.workspaceId,
    spaceId: data.spaceId,
    listId: data.listId,
    sprintId: data.sprintId,
    seqNumber,
    title,
    description: data.description || "",
    statusId: data.statusId || "todo",
    priority: data.priority || "none",
    assigneeIds: initialAssignees,
    reporterId: session.user.id,
    watcherIds,
    dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
    startDate: data.startDate ? new Date(data.startDate) : undefined,
    storyPoints: data.storyPoints,
    tags: data.tags || [],
    checklists: [],
    attachments: [],
    customFieldValues: [],
    dependencies: [],
    order: Date.now(),
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };

  const tCol = await tasksCol();
  await tCol.insertOne(task as any);

  // Activity log
  const actCol = await activityLogsCol();
  await actCol.insertOne({
    _id: randomUUID(),
    workspaceId: data.workspaceId,
    entityType: "task",
    entityId: taskId,
    actorId: session.user.id,
    trigger: "task_created",
    newValue: { title, seqNumber },
    createdAt: now,
  });

  // Notify assignees (filter out self)
  const notifyAssignees = initialAssignees.filter((id) => id !== session.user.id);
  if (notifyAssignees.length > 0) {
    void createNotifications({
      workspaceId: data.workspaceId,
      actorId: session.user.id,
      recipientIds: notifyAssignees,
      triggerType: "task_assigned",
      entityType: "task",
      entityId: taskId,
      title: `${session.user.name || "A team member"} assigned you to "${title}" (#${seqNumber})`,
    });
  }

  // SSE broadcast
  pushToWorkspace(data.workspaceId, {
    type: "task_created",
    payload: { taskId, spaceId: data.spaceId, listId: data.listId },
  });

  revalidatePath(`/${data.workspaceId}/${data.spaceId}`);
  return { success: true, taskId, seqNumber };
}

export async function updateTaskAction(
  taskId: string,
  updates: Record<string, unknown>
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
    "edit"
  );
  if (!perm.allowed) throw new Error("Edit permission required");

  const now = new Date();
  await tCol.updateOne({ _id: taskId }, { $set: { ...updates, updatedAt: now } });

  // Activity log
  const actCol = await activityLogsCol();
  const trigger = updates.statusId ? "status_changed" : updates.priority ? "priority_changed" : "task_updated";

  await actCol.insertOne({
    _id: randomUUID(),
    workspaceId: task.workspaceId,
    entityType: "task",
    entityId: taskId,
    actorId: session.user.id,
    trigger,
    previousValue: updates.statusId ? task.statusId : undefined,
    newValue: updates,
    createdAt: now,
  });

  pushToWorkspace(task.workspaceId, {
    type: "data_changed",
    payload: { entity: "task", id: taskId },
  });

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true };
}

export async function moveTaskAction(
  taskId: string,
  targetListId: string,
  targetStatusId: string,
  newOrder?: number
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
    "edit"
  );
  if (!perm.allowed) throw new Error("Edit permission required");

  const now = new Date();
  const updates: Record<string, unknown> = {
    listId: targetListId,
    statusId: targetStatusId,
    updatedAt: now,
  };
  if (typeof newOrder === "number") updates.order = newOrder;

  await tCol.updateOne({ _id: taskId }, { $set: updates });

  // Activity log
  const actCol = await activityLogsCol();
  await actCol.insertOne({
    _id: randomUUID(),
    workspaceId: task.workspaceId,
    entityType: "task",
    entityId: taskId,
    actorId: session.user.id,
    trigger: "task_moved",
    previousValue: { listId: task.listId, statusId: task.statusId },
    newValue: { listId: targetListId, statusId: targetStatusId },
    createdAt: now,
  });

  pushToWorkspace(task.workspaceId, {
    type: "task_moved",
    payload: { taskId, targetListId, targetStatusId },
  });

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true };
}

export async function deleteTaskAction(taskId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const tCol = await tasksCol();
  const task = await tCol.findOne({ _id: taskId });
  if (!task) throw new Error("Task not found");

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id,
    task.workspaceId,
    task.spaceId,
    "full_access"
  );
  if (!perm.allowed) throw new Error("Full access required to delete task");

  await tCol.updateOne({ _id: taskId }, { $set: { isArchived: true, updatedAt: new Date() } });

  pushToWorkspace(task.workspaceId, {
    type: "data_changed",
    payload: { entity: "task", id: taskId },
  });

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true };
}

export async function bulkUpdateTasksAction(
  taskIds: string[],
  updates: Record<string, unknown>
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  if (!taskIds || taskIds.length === 0) return { success: true, count: 0 };

  const tCol = await tasksCol();
  const now = new Date();
  const patch: Record<string, unknown> = { ...updates, updatedAt: now };

  if (patch.dueDate && typeof patch.dueDate === "string") {
    patch.dueDate = new Date(patch.dueDate);
  }

  await tCol.updateMany(
    { _id: { $in: taskIds } },
    { $set: patch }
  );

  return { success: true, count: taskIds.length };
}

export async function bulkDeleteTasksAction(taskIds: string[]) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  if (!taskIds || taskIds.length === 0) return { success: true, count: 0 };

  const tCol = await tasksCol();
  const now = new Date();

  await tCol.updateMany(
    { _id: { $in: taskIds } },
    { $set: { isArchived: true, updatedAt: now } }
  );

  return { success: true, count: taskIds.length };
}

export async function bulkDuplicateTasksAction(
  workspaceId: string,
  spaceId: string,
  taskIds: string[]
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");
  if (!taskIds || taskIds.length === 0) return { success: true, count: 0 };

  const tCol = await tasksCol();
  const existing = await tCol.find({ _id: { $in: taskIds } }).toArray();
  const now = new Date();
  const createdIds: string[] = [];

  for (const t of existing) {
    const newId = randomUUID();
    createdIds.push(newId);
    const { _id, ...rest } = t;
    await tCol.insertOne({
      ...rest,
      _id: newId,
      title: `${t.title} (Copy)`,
      createdAt: now,
      updatedAt: now,
    } as any);
  }

  return { success: true, count: createdIds.length };
}
