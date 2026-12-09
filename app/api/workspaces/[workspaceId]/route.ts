import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { requireOwner, requireOwnerOrAdmin } from "@/lib/permissions";
import { headers } from "next/headers";

type Params = { params: Promise<{ workspaceId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const col = await workspacesCol();

  const workspace = await col.findOne({
    _id: workspaceId,
    "members.userId": session.user.id,
  });

  if (!workspace)
    return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  return NextResponse.json(workspace);
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const err = await requireOwnerOrAdmin(session.user.id, workspaceId);
  if (err) return err;

  const body = await req.json();
  const { name, logoEmoji, logoUrl, slug } = body;

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name) updates.name = name.trim();
  if (logoEmoji !== undefined) updates.logoEmoji = logoEmoji;
  if (logoUrl !== undefined) updates.logoUrl = logoUrl;
  if (slug) {
    // Validate slug uniqueness
    const col = await workspacesCol();
    const existing = await col.findOne({ slug, _id: { $ne: workspaceId } });
    if (existing)
      return NextResponse.json({ error: "Slug already taken" }, { status: 409 });
    updates.slug = slug;
  }

  const col = await workspacesCol();
  await col.updateOne({ _id: workspaceId }, { $set: updates });

  return NextResponse.json({ success: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const err = await requireOwner(session.user.id, workspaceId);
  if (err) return err;

  const col = await workspacesCol();

  // Mark as deleting — actual cascade happens in background worker
  await col.updateOne(
    { _id: workspaceId },
    { $set: { status: "deleting", updatedAt: new Date() } }
  );

  // TODO: Enqueue 'workspace.delete' job in Agenda worker
  // await agendaQueue.now('workspace.delete', { workspaceId });

  return NextResponse.json({ success: true, message: "Workspace deletion queued" }, { status: 202 });
}
