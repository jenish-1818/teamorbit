import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import clientPromise from "@/lib/db/mongodb";
import { headers } from "next/headers";
import { ObjectId } from "mongodb";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");

  const client = await clientPromise;
  const db = client.db();

  const query = workspaceId
    ? { workspaceId, memberIds: session.user.id }
    : { memberIds: session.user.id };

  const projects = await db.collection("projects").find(query).toArray();
  return NextResponse.json(projects);
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { name, color, workspaceId } = body;

  if (!name?.trim()) {
    return NextResponse.json({ error: "Project name is required" }, { status: 400 });
  }

  const client = await clientPromise;
  const db = client.db();

  // Get the user's current workspace if workspaceId not provided
  let wsId = workspaceId;
  if (!wsId) {
    const user = await db.collection("user").findOne({ id: session.user.id });
    wsId = user?.currentWorkspaceId;
  }

  // Fallback: If still no workspace found, find user's workspace or auto-create one
  if (!wsId) {
    const ws = await db.collection("workspaces").findOne({ ownerId: session.user.id });
    if (ws) {
      wsId = ws._id.toString();
    } else {
      const defaultWs = {
        name: "My Workspace",
        slug: `my-workspace-${Date.now()}`,
        logo: "🚀",
        ownerId: session.user.id,
        memberIds: [session.user.id],
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const wsRes = await db.collection("workspaces").insertOne(defaultWs);
      wsId = wsRes.insertedId.toString();
    }

    await db.collection("user").updateOne(
      { id: session.user.id },
      { $set: { currentWorkspaceId: wsId } }
    );
  }

  const project = {
    name: name.trim(),
    color: color || "#4a7c59",
    workspaceId: wsId,
    ownerId: session.user.id,
    memberIds: [session.user.id],
    statuses: [
      { id: "todo", name: "To Do", color: "#6b7280", order: 0 },
      { id: "in-progress", name: "In Progress", color: "#3b82f6", order: 1 },
      { id: "review", name: "Review", color: "#f59e0b", order: 2 },
      { id: "done", name: "Done", color: "#10b981", order: 3 },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const result = await db.collection("projects").insertOne(project);
  const newProjectId = result.insertedId.toString();

  // Create initial demo task matching ClickUp onboarding example
  await db.collection("tasks").insertOne({
    title: `👋 Welcome to ${name.trim()} — click to see how a task works`,
    description: "This is a task. You can set a status, assign it to someone, add a due date, and leave comments. Try editing this task or create your own.",
    projectId: newProjectId,
    status: "todo",
    priority: "low",
    tags: ["demo"],
    assigneeName: session.user.name || "Jenish Bhadani",
    assigneeEmail: session.user.email,
    order: 0,
    subtasks: [
      { id: "st-1", title: "Try marking this subtask complete", completed: false },
      { id: "st-2", title: "Add another subtask below", completed: false }
    ],
    createdBy: session.user.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  // Mark onboarding complete
  await db.collection("user").updateOne(
    { id: session.user.id },
    { $set: { onboardingCompleted: true } }
  );

  return NextResponse.json({ ...project, _id: result.insertedId }, { status: 201 });
}
