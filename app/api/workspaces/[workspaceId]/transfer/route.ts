import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { requireOwner } from "@/lib/permissions";
import { headers } from "next/headers";
import { pushToWorkspace } from "@/lib/sse-clients";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const col = await workspacesCol();

  const err = await requireOwner(session.user.id, workspaceId);
  if (err) return err;

  const { targetUserId } = await req.json();
  if (!targetUserId) {
    return NextResponse.json({ error: "targetUserId is required" }, { status: 400 });
  }

  const workspace = await col.findOne({ _id: workspaceId });
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  const targetMember = workspace.members.find((m) => m.userId === targetUserId);
  if (!targetMember) {
    return NextResponse.json({ error: "Target user is not a member of this workspace" }, { status: 404 });
  }

  // Demote current owner to admin, promote target user to owner
  await col.updateOne(
    { _id: workspaceId },
    {
      $set: {
        ownerId: targetUserId,
        "members.$[prevOwner].role": "admin",
        "members.$[newOwner].role": "owner",
        updatedAt: new Date(),
      },
    },
    {
      arrayFilters: [
        { "prevOwner.userId": session.user.id },
        { "newOwner.userId": targetUserId },
      ],
    }
  );

  pushToWorkspace(workspaceId, {
    type: "ownership_transferred",
    payload: { previousOwnerId: session.user.id, newOwnerId: targetUserId },
  });

  return NextResponse.json({ success: true, newOwnerId: targetUserId });
}
