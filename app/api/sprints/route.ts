import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { sprintsCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");
  const spaceId = searchParams.get("spaceId");

  if (!workspaceId || !spaceId) {
    return NextResponse.json({ error: "workspaceId and spaceId required" }, { status: 400 });
  }

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id, workspaceId, spaceId, "view"
  );
  if (!perm.allowed) return perm.errorResponse!;

  const col = await sprintsCol();
  const sprints = await col
    .find({ workspaceId, spaceId })
    .sort({ createdAt: -1 })
    .toArray();

  return NextResponse.json(sprints);
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { workspaceId, spaceId, listId, name, goal, startDate, endDate } = body;

  if (!workspaceId || !spaceId || !name?.trim()) {
    return NextResponse.json({ error: "workspaceId, spaceId, and name are required" }, { status: 400 });
  }

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id, workspaceId, spaceId, "full_access"
  );
  if (!perm.allowed) return perm.errorResponse!;

  const now = new Date();
  const sprint = {
    _id: randomUUID(),
    workspaceId,
    spaceId,
    listId: listId || "",
    name: name.trim(),
    goal: goal || "",
    status: "planning" as const,
    startDate: startDate ? new Date(startDate) : undefined,
    endDate: endDate ? new Date(endDate) : undefined,
    createdBy: session.user.id,
    createdAt: now,
    updatedAt: now,
  };

  const col = await sprintsCol();
  await col.insertOne(sprint as Parameters<typeof col.insertOne>[0]);

  return NextResponse.json(sprint, { status: 201 });
}
