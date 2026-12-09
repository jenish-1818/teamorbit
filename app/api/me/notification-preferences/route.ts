import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { notificationPrefsCol } from "@/lib/db/collections";
import { headers } from "next/headers";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const col = await notificationPrefsCol();
  let prefs = await col.findOne({ userId: session.user.id, workspaceId });

  if (!prefs) {
    // Default preferences
    prefs = {
      _id: `${session.user.id}_${workspaceId}`,
      userId: session.user.id,
      workspaceId,
      emailNotifications: true,
      pushNotifications: true,
      mentionNotifications: true,
      assignmentNotifications: true,
      commentNotifications: true,
      dueDateNotifications: true,
      dailyDigest: false,
      quietHoursEnabled: false,
    };
  }

  return NextResponse.json(prefs);
}

export async function PATCH(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { workspaceId, ...updates } = body;
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const col = await notificationPrefsCol();
  const id = `${session.user.id}_${workspaceId}`;

  await col.updateOne(
    { _id: id },
    {
      $set: {
        ...updates,
        userId: session.user.id,
        workspaceId,
        updatedAt: new Date(),
      },
    },
    { upsert: true }
  );

  return NextResponse.json({ success: true, updates });
}
