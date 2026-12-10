"use server";

import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { requireOwner, requireOwnerOrAdmin } from "@/lib/permissions";
import { createNotification } from "@/lib/notifications/create-notification";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";

export async function createWorkspaceAction(formData: {
  name: string;
  slug?: string;
  logoUrl?: string;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const name = formData.name.trim();
  if (!name) throw new Error("Workspace name is required");

  const baseSlug =
    formData.slug?.trim() ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "");
  const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;

  const now = new Date();
  const workspaceId = randomUUID();

  const workspace = {
    _id: workspaceId,
    name,
    slug,
    logoUrl: formData.logoUrl,
    ownerId: session.user.id,
    members: [
      {
        userId: session.user.id,
        role: "owner" as const,
        joinedAt: now,
      },
    ],
    taskSeq: 0,
    plan: "free" as const,
    storageUsedBytes: 0,
    settings: {
      defaultSprintDurationWeeks: 2,
    },
    status: "active" as const,
    createdAt: now,
    updatedAt: now,
  };

  const col = await workspacesCol();
  await col.insertOne(workspace as any);

  revalidatePath("/");
  return { success: true, workspaceId, slug };
}

export async function inviteMemberAction(
  workspaceId: string,
  email: string,
  role: "admin" | "member" | "guest" = "member"
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) throw new Error("Only owners and admins can invite members");

  const col = await workspacesCol();
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await col.updateOne(
    { _id: workspaceId },
    {
      $push: {
        members: {
          userId: email.toLowerCase().trim(),
          role,
          inviteToken: token,
          inviteExpiresAt: expiresAt,
          joinedAt: new Date(),
        },
      } as any,
    }
  );

  return { success: true, token, expiresAt };
}

export async function acceptInviteAction(token: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Please log in to accept this invitation");

  const col = await workspacesCol();
  const workspace = await col.findOne({
    $or: [
      { "members.inviteToken": token },
      { "settings.inviteLinkToken": token },
    ],
  });

  if (!workspace) throw new Error("Invalid or expired invitation token");

  const userId = session.user.id;
  const isExisting = workspace.members.some((m) => m.userId === userId);
  if (isExisting) {
    return { success: true, workspaceId: workspace._id, message: "Already a member" };
  }

  const invitedMember = workspace.members.find((m) => m.inviteToken === token);
  const assignedRole = invitedMember?.role ?? "member";

  if (invitedMember) {
    await col.updateOne(
      { _id: workspace._id, "members.inviteToken": token },
      {
        $set: {
          "members.$.userId": userId,
          "members.$.role": assignedRole,
          "members.$.joinedAt": new Date(),
        },
        $unset: {
          "members.$.inviteToken": "",
          "members.$.inviteExpiresAt": "",
        },
      }
    );
  } else {
    await col.updateOne(
      { _id: workspace._id },
      {
        $push: {
          members: {
            userId,
            role: assignedRole,
            joinedAt: new Date(),
          },
        } as any,
      }
    );
  }

  // Notify admins
  const admins = workspace.members
    .filter((m) => m.role === "owner" || m.role === "admin")
    .map((m) => m.userId);

  createNotification({
    workspaceId: workspace._id,
    actorId: userId,
    recipientIds: admins,
    triggerType: "invite_accepted",
    entityType: "workspace",
    entityId: workspace._id,
    title: `${session.user.name || session.user.email} joined ${workspace.name}`,
  });

  revalidatePath(`/${workspace._id}`);
  return { success: true, workspaceId: workspace._id };
}

export async function updateWorkspaceAction(
  workspaceId: string,
  updates: { name?: string; logoUrl?: string; settings?: Record<string, unknown> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) throw new Error("Permission denied");

  const col = await workspacesCol();
  await col.updateOne(
    { _id: workspaceId },
    { $set: { ...updates, updatedAt: new Date() } }
  );

  revalidatePath(`/${workspaceId}`);
  return { success: true };
}

export async function deleteWorkspaceAction(workspaceId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) throw new Error("Unauthorized");

  const err = await requireOwner(session.user.id, workspaceId);
  if (err) throw new Error("Only the workspace owner can delete the workspace");

  const col = await workspacesCol();
  await col.updateOne(
    { _id: workspaceId },
    { $set: { status: "deleting", updatedAt: new Date() } }
  );

  revalidatePath("/");
  return { success: true };
}
