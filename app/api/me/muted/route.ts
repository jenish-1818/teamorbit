import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { mutedEntitiesCol } from "@/lib/db/collections";
import { headers } from "next/headers";
import { randomUUID } from "crypto";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");

  const query: Record<string, unknown> = { userId: session.user.id };
  if (workspaceId) query.workspaceId = workspaceId;

  const col = await mutedEntitiesCol();
  const muted = await col.find(query).toArray();

  return NextResponse.json(muted);
}

export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { workspaceId, entityType, entityId } = body;

  if (!workspaceId || !entityType || !entityId) {
    return NextResponse.json(
      { error: "workspaceId, entityType, and entityId are required" },
      { status: 400 }
    );
  }

  const col = await mutedEntitiesCol();
  await col.updateOne(
    { userId: session.user.id, entityType, entityId },
    {
      $set: {
        _id: randomUUID(),
        userId: session.user.id,
        workspaceId,
        entityType,
        entityId,
        mutedAt: new Date(),
      },
    },
    { upsert: true }
  );

  return NextResponse.json({ success: true, muted: true });
}

export async function DELETE(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const entityType = searchParams.get("entityType");
  const entityId = searchParams.get("entityId");

  if (!entityType || !entityId) {
    return NextResponse.json({ error: "entityType and entityId required" }, { status: 400 });
  }

  const col = await mutedEntitiesCol();
  await col.deleteOne({ userId: session.user.id, entityType: entityType as any, entityId });

  return NextResponse.json({ success: true, muted: false });
}
