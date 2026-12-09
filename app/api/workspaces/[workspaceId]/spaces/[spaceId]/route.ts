import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { spacesCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { headers } from "next/headers";

type Params = { params: Promise<{ workspaceId: string; spaceId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, spaceId } = await params;
  const perm = await requireSpaceMembershipAndPermission(
    session.user.id, workspaceId, spaceId, "view"
  );
  if (!perm.allowed) return perm.errorResponse!;

  const col = await spacesCol();
  const space = await col.findOne({ _id: spaceId, workspaceId });
  if (!space) return NextResponse.json({ error: "Space not found" }, { status: 404 });

  return NextResponse.json(space);
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, spaceId } = await params;
  const perm = await requireSpaceMembershipAndPermission(
    session.user.id, workspaceId, spaceId, "full_access"
  );
  if (!perm.allowed) return perm.errorResponse!;

  const body = await req.json();
  const { name, icon, color, isPrivate, isStarred } = body;

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name !== undefined) updates.name = name.trim();
  if (icon !== undefined) updates.icon = icon;
  if (color !== undefined) updates.color = color;
  if (isPrivate !== undefined) updates.isPrivate = isPrivate;
  if (isStarred !== undefined) updates.isStarred = isStarred;

  const col = await spacesCol();
  await col.updateOne({ _id: spaceId }, { $set: updates });

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, spaceId } = await params;
  const perm = await requireSpaceMembershipAndPermission(
    session.user.id, workspaceId, spaceId, "full_access"
  );
  if (!perm.allowed) return perm.errorResponse!;

  const { searchParams } = new URL(req.url);
  const permanent = searchParams.get("permanent") === "true";

  const col = await spacesCol();
  if (permanent) {
    await col.deleteOne({ _id: spaceId, workspaceId });
  } else {
    await col.updateOne({ _id: spaceId }, { $set: { isArchived: true, updatedAt: new Date() } });
  }

  return NextResponse.json({ success: true });
}
