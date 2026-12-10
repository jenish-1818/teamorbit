import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { notificationsCol } from "@/lib/db/collections";
import { headers } from "next/headers";

export async function PATCH(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const col = await notificationsCol();

  if (id === "all") {
    await col.updateMany(
      { recipientId: session.user.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    return NextResponse.json({ success: true, allRead: true });
  }

  const res = await col.updateOne(
    { _id: id, recipientId: session.user.id },
    { $set: { isRead: true, readAt: new Date() } }
  );

  if (res.matchedCount === 0) {
    return NextResponse.json({ error: "Notification not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
