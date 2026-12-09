import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { workspacesCol } from "@/lib/db/collections";
import { headers } from "next/headers";
import { createNotification } from "@/lib/notifications/create-notification";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const col = await workspacesCol();

  const workspace = await col.findOne({
    $or: [
      { "members.inviteToken": token },
      { "settings.inviteLinkToken": token },
      { "inviteLinks": { $elemMatch: { code: token, isActive: true } } },
    ],
  });

  if (!workspace) {
    return NextResponse.json({ error: "Invalid or expired invitation token" }, { status: 404 });
  }

  const invitedMember = (workspace.members as any[])?.find((m) => m.inviteToken === token);
  if (invitedMember?.inviteExpiresAt && new Date(invitedMember.inviteExpiresAt) < new Date()) {
    return NextResponse.json({ error: "Invitation has expired" }, { status: 410 });
  }

  const activeInviteLink = (workspace.inviteLinks as any[])?.find(
    (l) => l.code === token && l.isActive
  );

  const role = invitedMember?.role ?? activeInviteLink?.role ?? "member";
  const invitedEmail =
    invitedMember?.email ||
    (invitedMember?.userId && invitedMember.userId.includes("@") ? invitedMember.userId : undefined);

  return NextResponse.json({
    workspaceId: workspace._id,
    workspaceName: workspace.name,
    workspaceLogo: workspace.logoUrl,
    role,
    invitedEmail,
  });
}

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ error: "Please log in to accept this invitation" }, { status: 401 });
  }

  const { token } = await params;
  const col = await workspacesCol();

  const workspace = await col.findOne({
    $or: [
      { "members.inviteToken": token },
      { "settings.inviteLinkToken": token },
      { "inviteLinks": { $elemMatch: { code: token, isActive: true } } },
    ],
  });

  if (!workspace) {
    return NextResponse.json({ error: "Invalid or expired invitation token" }, { status: 404 });
  }

  const userId = session.user.id;
  const userEmail = session.user.email?.toLowerCase().trim();
  const existingMember = (workspace.members as any[])?.find(
    (m) => m.userId === userId || (userEmail && (m.email === userEmail || m.userId === userEmail))
  );

  if (existingMember && existingMember.status === "active" && existingMember.userId === userId) {
    return NextResponse.json({
      success: true,
      message: "Already a member of this workspace",
      workspaceId: workspace._id,
    });
  }

  const invitedMember = (workspace.members as any[])?.find(
    (m) => m.inviteToken === token || (userEmail && (m.email === userEmail || m.userId === userEmail))
  );
  const activeInviteLink = (workspace.inviteLinks as any[])?.find(
    (l) => l.code === token && l.isActive
  );
  const assignedRole = invitedMember?.role ?? activeInviteLink?.role ?? "member";

  if (invitedMember) {
    // Activate existing invited member slot
    const query = invitedMember.inviteToken
      ? { _id: workspace._id, "members.inviteToken": invitedMember.inviteToken }
      : { _id: workspace._id, "members.userId": invitedMember.userId };

    await col.updateOne(
      query,
      {
        $set: {
          "members.$.userId": userId,
          "members.$.email": userEmail,
          "members.$.role": assignedRole,
          "members.$.status": "active",
          "members.$.joinedAt": new Date(),
        },
        $unset: {
          "members.$.inviteToken": "",
          "members.$.inviteExpiresAt": "",
        },
      }
    );
  } else {
    // Joined via shareable invite link
    await col.updateOne(
      { _id: workspace._id },
      {
        $push: {
          members: {
            userId,
            email: userEmail,
            role: assignedRole,
            status: "active" as const,
            joinedAt: new Date(),
          },
        } as any,
      }
    );
  }

  // Notify workspace owner & admins
  const notifyRecipients = (workspace.members as any[])
    .filter((m) => (m.role === "owner" || m.role === "admin") && m.userId && m.userId !== userId)
    .map((m) => m.userId);

  if (notifyRecipients.length > 0) {
    createNotification({
      workspaceId: workspace._id,
      actorId: userId,
      recipientIds: notifyRecipients,
      triggerType: "invite_accepted",
      entityType: "workspace",
      entityId: workspace._id,
      title: `${session.user.name || session.user.email} joined ${workspace.name}`,
    });
  }

  return NextResponse.json({
    success: true,
    workspaceId: workspace._id,
    workspaceName: workspace.name,
  });
}
