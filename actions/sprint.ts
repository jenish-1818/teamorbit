"use server";

import { auth } from "@/lib/auth";
import { sprintsCol, tasksCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { pushToWorkspace } from "@/lib/sse-clients";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

export async function createSprintAction(data: {
  workspaceId: string;
  spaceId: string;
  listId: string;
  name: string;
  goal?: string;
  startDate?: string;
  endDate?: string;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id,
    data.workspaceId,
    data.spaceId,
    "full_access"
  );
  if (!perm.allowed) throw new Error("Full access required to create sprints");

  const now = new Date();
  const sprintId = randomUUID();

  const sprint = {
    _id: sprintId,
    workspaceId: data.workspaceId,
    spaceId: data.spaceId,
    listId: data.listId,
    name: data.name.trim(),
    goal: data.goal || "",
    status: "planning" as const,
    startDate: data.startDate ? new Date(data.startDate) : undefined,
    endDate: data.endDate ? new Date(data.endDate) : undefined,
    createdBy: session.user.id,
    createdAt: now,
    updatedAt: now,
  };

  const col = await sprintsCol();
  await col.insertOne(sprint as any);

  revalidatePath(`/${data.workspaceId}/${data.spaceId}/sprint`);
  return { success: true, sprintId };
}

export async function startSprintAction(sprintId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const col = await sprintsCol();
  const sprint = await col.findOne({ _id: sprintId });
  if (!sprint) throw new Error("Sprint not found");

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id,
    sprint.workspaceId,
    sprint.spaceId,
    "full_access"
  );
  if (!perm.allowed) throw new Error("Full access required to start sprint");

  // Sum total story points for tasks in this sprint
  const tCol = await tasksCol();
  const sprintTasks = await tCol.find({ sprintId, isArchived: false }).toArray();
  const totalPoints = sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);

  const now = new Date();
  await col.updateOne(
    { _id: sprintId },
    {
      $set: {
        status: "active",
        startDate: now,
        initialStoryPoints: totalPoints,
        burndownSnapshot: [{ date: now, remainingPoints: totalPoints }],
        updatedAt: now,
      },
    }
  );

  pushToWorkspace(sprint.workspaceId, {
    type: "sprint_started",
    payload: { sprintId, name: sprint.name },
  });

  revalidatePath(`/${sprint.workspaceId}/${sprint.spaceId}/sprint`);
  return { success: true };
}

export async function closeSprintAction(sprintId: string, rolloverSprintId?: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const col = await sprintsCol();
  const sprint = await col.findOne({ _id: sprintId });
  if (!sprint) throw new Error("Sprint not found");

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id,
    sprint.workspaceId,
    sprint.spaceId,
    "full_access"
  );
  if (!perm.allowed) throw new Error("Full access required to close sprint");

  const now = new Date();
  await col.updateOne(
    { _id: sprintId },
    { $set: { status: "closed", completedAt: now, updatedAt: now } }
  );

  // Rollover incomplete tasks
  const tCol = await tasksCol();
  if (rolloverSprintId) {
    await tCol.updateMany(
      { sprintId, statusId: { $ne: "done" }, isArchived: false },
      { $set: { sprintId: rolloverSprintId, updatedAt: now } }
    );
  } else {
    // Move back to backlog
    await tCol.updateMany(
      { sprintId, statusId: { $ne: "done" }, isArchived: false },
      { $unset: { sprintId: "" }, $set: { updatedAt: now } }
    );
  }

  pushToWorkspace(sprint.workspaceId, {
    type: "sprint_closed",
    payload: { sprintId, name: sprint.name },
  });

  revalidatePath(`/${sprint.workspaceId}/${sprint.spaceId}/sprint`);
  return { success: true };
}
