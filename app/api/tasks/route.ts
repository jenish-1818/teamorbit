import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { tasksCol, workspacesCol, activityLogsCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { createNotifications } from "@/lib/notifications/create-notification";
import { pushToWorkspace } from "@/lib/sse-clients";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");
  const spaceId = searchParams.get("spaceId");
  const listId = searchParams.get("listId");
  const sprintId = searchParams.get("sprintId");
  const projectId = searchParams.get("projectId"); // legacy compat

  const col = await tasksCol();
  const query: Record<string, unknown> = { isArchived: false };

  if (workspaceId) query.workspaceId = workspaceId;
  if (spaceId) query.spaceId = spaceId;
  if (listId) query.listId = listId;
  if (sprintId) query.sprintId = sprintId;
  if (projectId) {
    // Legacy compatibility: projectId was previously used as spaceId equivalent
    query.$or = [{ projectId }, { spaceId: projectId }];
  }

  let tasks = await col.find(query).sort({ order: 1, createdAt: -1 }).toArray();

  // If no tasks exist for this space/workspace, seed default example tasks assigned to the user
  const effectiveSpaceId = spaceId || projectId;
  if (tasks.length === 0 && workspaceId && effectiveSpaceId) {
    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    const tomorrowStr = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const inTwoDaysStr = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString().split("T")[0];

    const exampleTasks = [
      {
        _id: randomUUID(),
        workspaceId,
        spaceId: effectiveSpaceId,
        listId: listId || "default",
        seqNumber: 1,
        title: "Welcome to TeamOrbit! 👋",
        description: "This is an example task created for you. Click to open details, add subtasks, assign team members, and track progress.",
        statusId: "todo",
        status: "todo",
        priority: "urgent",
        reporterId: session.user.id,
        assigneeIds: [session.user.id],
        assigneeName: session.user.name || session.user.email,
        watcherIds: [session.user.id],
        tags: ["welcome", "onboarding"],
        order: 0,
        dueDateEnd: new Date(todayStr),
        dueDate: todayStr,
        checklists: [],
        attachments: [],
        dependencies: [],
        customFieldValues: [],
        subtasks: [
          { id: "st-1", title: "Explore Kanban Board & Drag Tasks", completed: true },
          { id: "st-2", title: "Check Calendar View to see task due dates", completed: false },
          { id: "st-3", title: "Create a new custom task", completed: false },
        ],
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        projectId: effectiveSpaceId,
      },
      {
        _id: randomUUID(),
        workspaceId,
        spaceId: effectiveSpaceId,
        listId: listId || "default",
        seqNumber: 2,
        title: "Explore Board & Calendar Views 📅",
        description: "Tasks with assigned due dates appear automatically in the Calendar view!",
        statusId: "in_progress",
        status: "in_progress",
        priority: "normal",
        reporterId: session.user.id,
        assigneeIds: [session.user.id],
        assigneeName: session.user.name || session.user.email,
        watcherIds: [session.user.id],
        tags: ["feature"],
        order: 1,
        dueDateEnd: new Date(tomorrowStr),
        dueDate: tomorrowStr,
        checklists: [],
        attachments: [],
        dependencies: [],
        customFieldValues: [],
        subtasks: [],
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        projectId: effectiveSpaceId,
      },
      {
        _id: randomUUID(),
        workspaceId,
        spaceId: effectiveSpaceId,
        listId: listId || "default",
        seqNumber: 3,
        title: "Try creating your first task ✨",
        description: "Use the '+ Add task' button on Board, List, or Calendar view to add your own tasks.",
        statusId: "done",
        status: "done",
        priority: "low",
        reporterId: session.user.id,
        assigneeIds: [session.user.id],
        assigneeName: session.user.name || session.user.email,
        watcherIds: [session.user.id],
        tags: ["demo"],
        order: 2,
        dueDateEnd: new Date(inTwoDaysStr),
        dueDate: inTwoDaysStr,
        checklists: [],
        attachments: [],
        dependencies: [],
        customFieldValues: [],
        subtasks: [],
        isArchived: false,
        createdAt: now,
        updatedAt: now,
        projectId: effectiveSpaceId,
      },
    ];

    await col.insertMany(exampleTasks as any);
    tasks = exampleTasks as any;
  }

  return NextResponse.json(tasks);
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const {
    title, description, workspaceId, spaceId, listId, statusId,
    priority = "medium", assigneeIds = [], tags = [], dueDate,
    storyPoints, sprintId, projectId // legacy compat
  } = body;

  if (!title?.trim())
    return NextResponse.json({ error: "Task title is required" }, { status: 400 });

  // For new workspace-scoped tasks, validate permissions
  const effectiveWorkspaceId = workspaceId;
  const effectiveSpaceId = spaceId || projectId;

  if (effectiveWorkspaceId && effectiveSpaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, effectiveWorkspaceId, effectiveSpaceId, "edit"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  // Atomic task sequence increment
  let seqNumber = 0;
  if (effectiveWorkspaceId) {
    const workspaces = await workspacesCol();
    const result = await workspaces.findOneAndUpdate(
      { _id: effectiveWorkspaceId },
      { $inc: { taskSeq: 1 } },
      { returnDocument: "after", projection: { taskSeq: 1 } }
    );
    seqNumber = result?.taskSeq ?? 0;
  }

  // Calculate order
  const col = await tasksCol();
  const maxOrderTask = await col
    .find({ listId: listId || effectiveSpaceId, statusId })
    .sort({ order: -1 })
    .limit(1)
    .toArray();
  const order = maxOrderTask.length > 0 ? (maxOrderTask[0].order ?? 0) + 1 : 0;

  const now = new Date();
  const taskId = randomUUID();

  const task = {
    _id: taskId,
    workspaceId: effectiveWorkspaceId || "",
    spaceId: effectiveSpaceId || "",
    listId: listId || "",
    seqNumber,
    title: title.trim(),
    description: description || "",
    statusId: statusId || "todo",
    // Legacy status field for backward compat
    status: statusId || "todo",
    priority,
    storyPoints: storyPoints || null,
    sprintId: sprintId || null,
    reporterId: session.user.id,
    assigneeIds: assigneeIds as string[],
    watcherIds: [session.user.id, ...(assigneeIds as string[])],
    tags,
    order,
    dueDateStart: null,
    dueDateEnd: dueDate ? new Date(dueDate) : null,
    checklists: [],
    attachments: [],
    dependencies: [],
    customFieldValues: [],
    subtasks: [],
    isArchived: false,
    createdAt: now,
    updatedAt: now,
    // Legacy fields for backward compat
    projectId: effectiveSpaceId || "",
    dueDate: dueDate ? new Date(dueDate) : null,
    assigneeId: assigneeIds[0] || null,
    createdBy: session.user.id,
  };

  await col.insertOne(task as any);

  // Write activity log
  if (effectiveWorkspaceId) {
    const actLogs = await activityLogsCol();
    await actLogs.insertOne({
      _id: randomUUID(),
      workspaceId: effectiveWorkspaceId,
      entityType: "task",
      entityId: taskId,
      actorId: session.user.id,
      trigger: "task_created",
      newValue: { title: task.title },
      createdAt: now,
    });

    // Notify assignees
    if (assigneeIds.length > 0) {
      void createNotifications({
        workspaceId: effectiveWorkspaceId,
        actorId: session.user.id,
        recipientIds: assigneeIds,
        triggerType: "task_assigned",
        entityType: "task",
        entityId: taskId,
        title: `${session.user.name || "Someone"} assigned you to "${task.title}"`,
      });
    }

    // Broadcast real-time update
    pushToWorkspace(effectiveWorkspaceId, { type: "data_changed", payload: { entity: "task", id: taskId } });
  }

  return NextResponse.json(task, { status: 201 });
}

export async function PATCH(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id, ...updates } = body;

  if (!id) return NextResponse.json({ error: "Task ID is required" }, { status: 400 });

  const col = await tasksCol();

  // Check permission if workspaceId/spaceId present in task
  const existingTask = await col.findOne({ _id: id });
  if (!existingTask) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (existingTask.workspaceId && existingTask.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, existingTask.workspaceId, existingTask.spaceId, "edit"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  const now = new Date();
  await col.updateOne(
    { _id: id },
    { $set: { ...updates, updatedAt: now } }
  );

  // Write activity log
  if (existingTask.workspaceId) {
    const actLogs = await activityLogsCol();
    const trigger = updates.status
      ? "status_changed"
      : updates.priority
      ? "priority_changed"
      : updates.dueDateEnd
      ? "due_date_updated"
      : "task_updated";

    await actLogs.insertOne({
      _id: randomUUID(),
      workspaceId: existingTask.workspaceId,
      entityType: "task",
      entityId: id,
      actorId: session.user.id,
      trigger,
      previousValue: updates.status ? (existingTask.status || existingTask.statusId) : undefined,
      newValue: updates,
      createdAt: now,
    });

    // Broadcast real-time update
    pushToWorkspace(existingTask.workspaceId, {
      type: "data_changed",
      payload: { entity: "task", id },
    });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Task ID is required" }, { status: 400 });

  const col = await tasksCol();
  const task = await col.findOne({ _id: id });
  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (task.workspaceId && task.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id, task.workspaceId, task.spaceId, "full_access"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  await col.updateOne({ _id: id }, { $set: { isArchived: true, updatedAt: new Date() } });

  if (task.workspaceId) {
    pushToWorkspace(task.workspaceId, { type: "data_changed", payload: { entity: "task", id } });
  }

  return NextResponse.json({ success: true });
}
