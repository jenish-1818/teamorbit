import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol, spacesCol } from "@/lib/db/collections";
import { requireOwnerOrAdmin, getWorkspaceRole } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

// GET /api/workspaces/[workspaceId]/spaces — list spaces accessible to the user
export async function GET(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;

  // Verify workspace membership
  const workspaces = await workspacesCol();
  const ws = await workspaces.findOne(
    { _id: workspaceId, "members.userId": session.user.id },
    { projection: { "members.$": 1 } }
  );

  if (!ws) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  const isOwnerOrAdmin =
    ws.members?.[0]?.role === "owner" || ws.members?.[0]?.role === "admin";

  const col = await spacesCol();

  let query: Record<string, unknown>;
  if (isOwnerOrAdmin) {
    // See all non-archived spaces
    query = { workspaceId, isArchived: false };
  } else {
    // Members see public spaces OR spaces they are explicitly invited to
    query = {
      workspaceId,
      isArchived: false,
      $or: [{ isPrivate: false }, { "members.userId": session.user.id }],
    };
  }

  const spaces = await col.find(query).sort({ name: 1 }).toArray();
  return NextResponse.json(spaces);
}

// POST /api/workspaces/[workspaceId]/spaces — create a new space
export async function POST(
  req: Request,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const role = await getWorkspaceRole(session.user.id, workspaceId);
  if (!role) return NextResponse.json({ error: "Not a workspace member" }, { status: 403 });
  if (role === "guest") return NextResponse.json({ error: "Guests cannot create spaces" }, { status: 403 });

  const body = await req.json();
  const { name, isPrivate = false, icon, color } = body;

  if (!name?.trim())
    return NextResponse.json({ error: "Space name is required" }, { status: 400 });

  const now = new Date();
  const spaceId = randomUUID();
  const defaultListId = randomUUID();

  const space = {
    _id: spaceId,
    workspaceId,
    name: name.trim(),
    icon: icon || "📁",
    color: color || "#10b981",
    isPrivate: !!isPrivate,
    isArchived: false,
    members: [
      {
        userId: session.user.id,
        permission: "full_access" as const,
      },
    ],
    folders: [],
    lists: [
      {
        _id: defaultListId,
        name: "List",
        order: 0,
        statuses: [
          { _id: randomUUID(), name: "To Do", color: "#94a3b8", category: "todo" as const, order: 0 },
          { _id: randomUUID(), name: "In Progress", color: "#3b82f6", category: "in_progress" as const, order: 1 },
          { _id: randomUUID(), name: "Review", color: "#a855f7", category: "in_progress" as const, order: 2 },
          { _id: randomUUID(), name: "Done", color: "#10b981", category: "done" as const, order: 3 },
        ],
      },
    ],
    createdBy: session.user.id,
    createdAt: now,
    updatedAt: now,
  };

  const col = await spacesCol();
  await col.insertOne(space as Parameters<typeof col.insertOne>[0]);

  return NextResponse.json(space, { status: 201 });
}
