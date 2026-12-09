import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { requireOwnerOrAdmin } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

type Params = { params: Promise<{ workspaceId: string }> };

// GET /api/workspaces/[workspaceId]/members — list members
export async function GET(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const col = await workspacesCol();

  const workspace = await col.findOne(
    { _id: workspaceId, "members.userId": session.user.id },
    { projection: { members: 1 } }
  );

  if (!workspace)
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  return NextResponse.json(workspace.members ?? []);
}

// POST /api/workspaces/[workspaceId]/members — invite a new member
export async function POST(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) return err;

  const body = await req.json();
  const { email, role } = body;

  if (!email?.trim())
    return NextResponse.json({ error: "Email is required" }, { status: 400 });

  const allowedRoles = ["admin", "member", "guest"];
  if (!allowedRoles.includes(role))
    return NextResponse.json({ error: "Invalid role" }, { status: 400 });

  const col = await workspacesCol();

  // Check if already a member
  const existing = await col.findOne({
    _id: workspaceId,
    "members.email": email.toLowerCase().trim(),
  });

  if (existing)
    return NextResponse.json({ error: "User is already a member or has a pending invite" }, { status: 409 });

  const inviteToken = randomUUID();
  const inviteExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const newMember = {
    userId: "", // will be set on acceptance
    email: email.toLowerCase().trim(),
    role,
    status: "invited" as const,
    inviteToken,
    inviteExpiresAt,
  };

  await col.updateOne(
    { _id: workspaceId },
    { $push: { members: newMember }, $set: { updatedAt: new Date() } }
  );

  // TODO: Enqueue invitation email job
  // await agendaQueue.now('email.send', { type: 'workspace_invite', to: email, token: inviteToken, workspaceId });

  return NextResponse.json({ success: true, inviteToken }, { status: 201 });
}
