import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { tasksCol } from "@/lib/db/collections";
import { requireSpaceMembershipAndPermission } from "@/lib/permissions";
import { saveFile } from "@/lib/storage";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import type { IAttachment } from "@/lib/db/models";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ taskId: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { taskId } = await params;
  const col = await tasksCol();
  const task = await col.findOne({ _id: taskId });

  if (!task) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  if (task.workspaceId && task.spaceId) {
    const perm = await requireSpaceMembershipAndPermission(
      session.user.id,
      task.workspaceId,
      task.spaceId,
      "edit"
    );
    if (!perm.allowed) return perm.errorResponse!;
  }

  const formData = await req.formData();
  const file = formData.get("file") as File | null;

  if (!file) {
    return NextResponse.json({ error: "File is required" }, { status: 400 });
  }

  // Max 25MB check
  if (file.size > 25 * 1024 * 1024) {
    return NextResponse.json({ error: "File exceeds 25MB limit" }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const storageKey = await saveFile(buffer, file.name, file.type);

  const attachment: IAttachment = {
    _id: randomUUID(),
    storageKey,
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || "application/octet-stream",
    uploadedBy: session.user.id,
    uploadedAt: new Date(),
  };

  await col.updateOne(
    { _id: taskId },
    {
      $push: { attachments: attachment as any },
      $set: { updatedAt: new Date() },
    }
  );

  return NextResponse.json(attachment, { status: 201 });
}
