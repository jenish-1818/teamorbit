import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const col = await workspacesCol();
  const userEmail = session.user.email?.toLowerCase().trim();

  // Find all workspaces where user is a member (by userId or email)
  const workspaces = await col
    .find({
      $or: [
        { "members.userId": session.user.id },
        ...(userEmail
          ? [{ "members.userId": userEmail }, { "members.email": userEmail }]
          : []),
      ],
    })
    .toArray();

  return NextResponse.json({ workspaces });
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, logoEmoji, logoUrl } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Workspace name is required" }, { status: 400 });
  }

  const baseSlug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");

  const slug = `${baseSlug}-${Date.now()}`;
  const col = await workspacesCol();

  // Check slug uniqueness
  const existing = await col.findOne({ slug });
  if (existing) {
    return NextResponse.json({ error: "Slug already taken" }, { status: 409 });
  }

  const now = new Date();
  const workspaceId = randomUUID();

  const workspace = {
    _id: workspaceId,
    name: name.trim(),
    slug,
    logoEmoji: logoEmoji || "🏢",
    logoUrl: logoUrl || undefined,
    status: "active" as const,
    taskSeq: 0,
    members: [
      {
        userId: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: "owner" as const,
        status: "active" as const,
        joinedAt: now,
      },
    ],
    inviteLinks: [],
    createdBy: session.user.id,
    createdAt: now,
    updatedAt: now,
  };

  await col.insertOne(workspace as Parameters<typeof col.insertOne>[0]);

  // Mark user's onboarding as started (set currentWorkspaceId on user)
  const db = (await import("@/lib/db/collections")).getDb;
  const dbInstance = await db();
  await dbInstance.collection("user").updateOne(
    { id: session.user.id },
    { $set: { currentWorkspaceId: workspaceId } }
  );

  return NextResponse.json(workspace, { status: 201 });
}
