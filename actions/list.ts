"use server";

import { auth } from "@/lib/auth";
import { spacesCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import type { ITaskStatus } from "@/lib/db/models";

export async function createListAction(
  workspaceId: string,
  spaceId: string,
  name: string
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "edit");
  if (!perm.allowed) throw new Error("Edit permission required to create lists");

  const col = await spacesCol();
  const space = await col.findOne({ _id: spaceId });
  if (!space) throw new Error("Space not found");

  const listId = randomUUID();
  const newList = {
    _id: listId,
    name: name.trim(),
    order: (space.lists?.length || 0),
    statuses: [
      { _id: "todo", name: "To Do", color: "#94a3b8", type: "todo" as const, order: 0 },
      { _id: "in_progress", name: "In Progress", color: "#3b82f6", type: "in_progress" as const, order: 1 },
      { _id: "review", name: "Review", color: "#f59e0b", type: "review" as const, order: 2 },
      { _id: "done", name: "Done", color: "#10b981", type: "done" as const, order: 3 },
    ],
    customFields: [],
    createdAt: new Date(),
  };

  await col.updateOne(
    { _id: spaceId },
    {
      $push: { lists: newList as any },
      $set: { updatedAt: new Date() },
    }
  );

  revalidatePath(`/${workspaceId}/${spaceId}`);
  return { success: true, listId };
}

export async function updateListStatusesAction(
  workspaceId: string,
  spaceId: string,
  listId: string,
  statuses: ITaskStatus[]
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "full_access");
  if (!perm.allowed) throw new Error("Full access permission required to configure statuses");

  const col = await spacesCol();
  await col.updateOne(
    { _id: spaceId, "lists._id": listId },
    {
      $set: {
        "lists.$.statuses": statuses,
        updatedAt: new Date(),
      },
    }
  );

  revalidatePath(`/${workspaceId}/${spaceId}`);
  return { success: true };
}

export async function reorderListsAction(
  workspaceId: string,
  spaceId: string,
  orderedListIds: string[]
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "edit");
  if (!perm.allowed) throw new Error("Edit permission required to reorder lists");

  const col = await spacesCol();
  const space = await col.findOne({ _id: spaceId });
  if (!space) throw new Error("Space not found");

  const listMap = new Map(space.lists.map((l) => [l._id, l]));
  const reordered = orderedListIds
    .map((id, index) => {
      const item = listMap.get(id);
      return item ? { ...item, order: index } : null;
    })
    .filter(Boolean);

  await col.updateOne(
    { _id: spaceId },
    { $set: { lists: reordered as any, updatedAt: new Date() } }
  );

  revalidatePath(`/${workspaceId}/${spaceId}`);
  return { success: true };
}
