"use server";

import { auth } from "@/lib/auth";
import { tasksCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

export async function createSubtaskAction(taskId: string, title: string) {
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

  const subtaskId = randomUUID();
  const subtask = {
    _id: subtaskId,
    title: title.trim(),
    statusId: "todo",
    isDone: false,
  };

  await tCol.updateOne(
    { _id: taskId },
    {
      $push: { subtasks: subtask as any },
      $set: { updatedAt: new Date() },
    }
  );

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true, subtask };
}

export async function toggleSubtaskAction(
  taskId: string,
  subtaskId: string,
  isDone: boolean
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

  await tCol.updateOne(
    { _id: taskId, "subtasks._id": subtaskId },
    {
      $set: {
        "subtasks.$.isDone": isDone,
        "subtasks.$.statusId": isDone ? "done" : "todo",
        updatedAt: new Date(),
      },
    }
  );

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true };
}

export async function deleteSubtaskAction(taskId: string, subtaskId: string) {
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

  await tCol.updateOne(
    { _id: taskId },
    {
      $pull: { subtasks: { _id: subtaskId } as any },
      $set: { updatedAt: new Date() },
    }
  );

  revalidatePath(`/${task.workspaceId}/${task.spaceId}`);
  return { success: true };
}
