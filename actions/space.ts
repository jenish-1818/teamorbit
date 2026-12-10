"use server";

import { auth } from "@/lib/auth";
import { spacesCol } from "@/lib/db/collections";
import { requireOwnerOrAdmin, requireSpaceMembershipAndPermission, getWorkspaceRole } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

export async function createSpaceAction(data: {
  workspaceId: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  isPrivate?: boolean;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const role = await getWorkspaceRole(session.user.id, data.workspaceId);
  if (!role) throw new Error("You must be a member of this workspace to create a space");
  if (role === "guest") throw new Error("Guests cannot create spaces");

  const name = data.name.trim();
  if (!name) throw new Error("Space name is required");

  const now = new Date();
  const spaceId = randomUUID();
  const defaultListId = randomUUID();

  const space = {
    _id: spaceId,
    workspaceId: data.workspaceId,
    name,
    description: data.description,
    icon: data.icon || "Folder",
    color: data.color || "#6366f1",
    isPrivate: Boolean(data.isPrivate),
    members: [
      {
        userId: session.user.id,
        permission: "full_access" as const,
        joinedAt: now,
      },
    ],
    lists: [
      {
        _id: defaultListId,
        name: "General",
        order: 0,
        statuses: [
          { _id: "todo", name: "To Do", color: "#94a3b8", type: "todo" as const, order: 0 },
          { _id: "in_progress", name: "In Progress", color: "#3b82f6", type: "in_progress" as const, order: 1 },
          { _id: "review", name: "Review", color: "#f59e0b", type: "review" as const, order: 2 },
          { _id: "done", name: "Done", color: "#10b981", type: "done" as const, order: 3 },
        ],
        customFields: [],
        createdAt: now,
      },
    ],
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };

  const col = await spacesCol();
  await col.insertOne(space as any);

  revalidatePath(`/${data.workspaceId}`);
  return { success: true, spaceId };
}

export async function updateSpaceAction(
  workspaceId: string,
  spaceId: string,
  updates: { name?: string; description?: string; icon?: string; color?: string; isPrivate?: boolean }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "full_access");
  if (!perm.allowed) throw new Error("Full access permission required to update space");

  const col = await spacesCol();
  await col.updateOne(
    { _id: spaceId },
    { $set: { ...updates, updatedAt: new Date() } }
  );

  revalidatePath(`/${workspaceId}/${spaceId}`);
  return { success: true };
}

export async function archiveSpaceAction(workspaceId: string, spaceId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "full_access");
  if (!perm.allowed) throw new Error("Full access required to archive space");

  const col = await spacesCol();
  await col.updateOne(
    { _id: spaceId },
    { $set: { isArchived: true, updatedAt: new Date() } }
  );

  revalidatePath(`/${workspaceId}`);
  return { success: true };
}

export async function toggleStarSpaceAction(workspaceId: string, spaceId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const col = await spacesCol();
  const space = await col.findOne({ _id: spaceId, workspaceId });
  if (!space) throw new Error("Space not found");

  const isStarred = !(space as any).isStarred;
  await col.updateOne(
    { _id: spaceId },
    { $set: { isStarred, updatedAt: new Date() } }
  );

  revalidatePath(`/${workspaceId}`);
  return { success: true, isStarred };
}

export async function renameSpaceAction(workspaceId: string, spaceId: string, name: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const trimmed = name.trim();
  if (!trimmed) throw new Error("Space name is required");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "full_access");
  if (!perm.allowed) throw new Error("Full access required to rename space");

  const col = await spacesCol();
  await col.updateOne(
    { _id: spaceId },
    { $set: { name: trimmed, updatedAt: new Date() } }
  );

  revalidatePath(`/${workspaceId}`);
  return { success: true };
}

export async function deleteSpaceAction(workspaceId: string, spaceId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const perm = await requireSpaceMembershipAndPermission(session.user.id, workspaceId, spaceId, "full_access");
  if (!perm.allowed) throw new Error("Full access required to delete space");

  const col = await spacesCol();
  await col.deleteOne({ _id: spaceId, workspaceId });

  revalidatePath(`/${workspaceId}`);
  return { success: true };
}
