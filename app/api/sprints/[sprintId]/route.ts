import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { sprintsCol, tasksCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { headers } from "next/headers";
import { pushToWorkspace } from "@/lib/sse-clients";

type Params = { params: Promise<{ sprintId: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { sprintId } = await params;
  const col = await sprintsCol();
  const sprint = await col.findOne({ _id: sprintId });

  if (!sprint) return NextResponse.json({ error: "Sprint not found" }, { status: 404 });
  return NextResponse.json(sprint);
}

export async function PATCH(req: Request, { params }: Params) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { sprintId } = await params;
  const col = await sprintsCol();
  const sprint = await col.findOne({ _id: sprintId });

  if (!sprint) return NextResponse.json({ error: "Sprint not found" }, { status: 404 });

  const perm = await requireSpaceMembershipAndPermission(
    session.user.id, sprint.workspaceId, sprint.spaceId, "full_access"
  );
  if (!perm.allowed) return perm.errorResponse!;

  const body = await req.json();
  const { action } = body;

  if (action === "start") {
    // Check no other sprint is active
    const activeCount = await col.countDocuments({
      spaceId: sprint.spaceId,
      status: "active",
    });
    if (activeCount > 0) {
      return NextResponse.json({ error: "Another sprint is already active" }, { status: 409 });
    }

    await col.updateOne(
      { _id: sprintId },
      { $set: { status: "active", startDate: body.startDate ? new Date(body.startDate) : new Date(), updatedAt: new Date() } }
    );

    pushToWorkspace(sprint.workspaceId, { type: "data_changed", payload: { entity: "sprint", id: sprintId } });
    return NextResponse.json({ success: true });
  }

  if (action === "close") {
    const { rolloverOption = "backlog" } = body; // 'backlog' | 'next-sprint' | 'none'

    // Move incomplete tasks to backlog or next sprint
    const taskCol = await tasksCol();
    const incompleteTasks = await taskCol
      .find({ sprintId, status: { $ne: "done" }, isArchived: false })
      .toArray();

    if (rolloverOption === "backlog" && incompleteTasks.length > 0) {
      await taskCol.updateMany(
        { sprintId, status: { $ne: "done" }, isArchived: false },
        { $unset: { sprintId: "" }, $set: { updatedAt: new Date() } }
      );
    }

    await col.updateOne(
      { _id: sprintId },
      { $set: { status: "completed", endDate: new Date(), updatedAt: new Date() } }
    );

    pushToWorkspace(sprint.workspaceId, { type: "data_changed", payload: { entity: "sprint", id: sprintId } });
    return NextResponse.json({ success: true, rolledOver: incompleteTasks.length });
  }

  // Generic update
  const { name, goal, startDate, endDate } = body;
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (name) updates.name = name;
  if (goal !== undefined) updates.goal = goal;
  if (startDate) updates.startDate = new Date(startDate);
  if (endDate) updates.endDate = new Date(endDate);

  await col.updateOne({ _id: sprintId }, { $set: updates });
  return NextResponse.json({ success: true });
}
