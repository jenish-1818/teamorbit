import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { requireOwnerOrAdmin } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

type Params = { params: Promise<{ workspaceId: string }> };

// POST — generate a shareable invite link
export async function POST(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) return err;

  const code = randomUUID().replace(/-/g, "");
  const inviteLink = {
    code,
    role: "member" as const,
    createdBy: session.user.id,
    createdAt: new Date(),
    isActive: true,
  };

  const col = await workspacesCol();
  await col.updateOne(
    { _id: workspaceId },
    {
      $push: { inviteLinks: inviteLink },
      $set: { updatedAt: new Date() },
    }
  );

  return NextResponse.json({ code, inviteLink }, { status: 201 });
}

// DELETE — revoke all active invite links
export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) return err;

  const col = await workspacesCol();
  await col.updateOne(
    { _id: workspaceId },
    {
      $set: { "inviteLinks.$[].isActive": false, updatedAt: new Date() },
    }
  );

  return NextResponse.json({ success: true });
}
