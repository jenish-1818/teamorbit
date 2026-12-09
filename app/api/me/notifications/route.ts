import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { notificationsCol } from "@/lib/db/collections";
import { headers } from "next/headers";

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const page = parseInt(searchParams.get("page") ?? "1");
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "20"), 50);
  const onlyUnread = searchParams.get("unread") === "true";
  const skip = (page - 1) * limit;

  const query: Record<string, unknown> = { recipientId: session.user.id };
  if (onlyUnread) query.isRead = false;

  const col = await notificationsCol();
  const [notifications, totalUnread] = await Promise.all([
    col.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
    col.countDocuments({ recipientId: session.user.id, isRead: false }),
  ]);

  return NextResponse.json({ notifications, totalUnread, page, limit });
}

export async function DELETE(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const col = await notificationsCol();
  await col.deleteMany({ recipientId: session.user.id });

  return NextResponse.json({ success: true });
}
