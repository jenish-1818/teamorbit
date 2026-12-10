import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { requireOwnerOrAdmin } from "@/lib/permissions";
import { headers } from "next/headers";

type Params = { params: Promise<{ workspaceId: string; userId: string }> };

// PATCH /api/workspaces/[workspaceId]/members/[userId] — update member role
export async function PATCH(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, userId: targetUserId } = await params;
  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) return err;

  const body = await req.json();
  const { role } = body;

  const allowedRoles = ["owner", "admin", "member", "guest"];
  if (!role || !allowedRoles.includes(role)) {
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });
  }

  const col = await workspacesCol();
  const decodedUserId = decodeURIComponent(targetUserId);

  const res = await col.updateOne(
    { _id: workspaceId },
    {
      $set: {
        "members.$[elem].role": role,
        updatedAt: new Date(),
      },
    },
    {
      arrayFilters: [
        {
          $or: [
            { "elem.userId": decodedUserId },
            { "elem.email": decodedUserId },
          ],
        },
      ],
    }
  );

  if (res.matchedCount === 0) {
    return NextResponse.json({ error: "Member not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

// DELETE /api/workspaces/[workspaceId]/members/[userId] — remove member or revoke invite
export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, userId: targetUserId } = await params;
  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) return err;

  const col = await workspacesCol();
  const decodedUserId = decodeURIComponent(targetUserId);

  // Check that target is not owner
  const workspace = await col.findOne({ _id: workspaceId });
  if (!workspace) {
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  }

  const targetMember = (workspace.members as any[])?.find(
    (m) => m.userId === decodedUserId || m.email === decodedUserId || m.inviteToken === decodedUserId
  );

  if (targetMember?.role === "owner") {
    return NextResponse.json({ error: "Cannot remove the workspace owner" }, { status: 400 });
  }

  await col.updateOne(
    { _id: workspaceId },
    {
      $pull: {
        members: {
          $or: [
            { userId: decodedUserId },
            { email: decodedUserId },
            { inviteToken: decodedUserId },
          ],
        },
      } as any,
      $set: { updatedAt: new Date() },
    }
  );

  return NextResponse.json({ success: true });
}
