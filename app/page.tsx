import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { workspacesCol, getDb } from "@/lib/db/collections";
import { headers } from "next/headers";

export default async function HomePage() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  // Check if user has completed onboarding
  const db = await getDb();
  const userDoc = await db.collection("user").findOne({ id: session.user.id });
  const onboardingCompleted = userDoc?.onboardingCompleted === true;

  // If onboarding not completed, check if they have any workspace at all
  if (!onboardingCompleted) {
    const col = await workspacesCol();
    const existingWorkspace = await col.findOne({
      "members.userId": session.user.id,
    });

    if (!existingWorkspace) {
      // No workspace at all → create workspace first
      redirect("/onboarding/create-workspace");
    }

    // Has workspace but onboarding not marked complete → send to create project
    // Check if workspace has any spaces
    const spacesCollection = db.collection("spaces");
    const spaceCount = await spacesCollection.countDocuments({
      workspaceId: existingWorkspace._id,
      isArchived: false,
    });

    if (spaceCount === 0) {
      redirect("/onboarding/create-project");
    }

    // They have workspace + spaces, mark onboarding complete and continue
    await db.collection("user").updateOne(
      { id: session.user.id },
      { $set: { onboardingCompleted: true } }
    );
  }

  // Normal flow: find workspace and redirect
  const col = await workspacesCol();
  const userEmail = session.user.email?.toLowerCase().trim();

  // Find workspace by user ID or invited email
  const workspace = await col.findOne({
    $or: [
      { "members.userId": session.user.id },
      ...(userEmail
        ? [{ "members.userId": userEmail }, { "members.email": userEmail }]
        : []),
    ],
  });

  if (workspace) {
    const isAlreadyActive = (workspace.members as any[])?.some(
      (m) => m.userId === session.user.id
    );

    // If not already active by ID but has an invited email slot, activate via arrayFilters
    if (!isAlreadyActive && userEmail) {
      await col.updateOne(
        { _id: workspace._id },
        {
          $set: {
            "members.$[elem].userId": session.user.id,
            "members.$[elem].email": userEmail,
            "members.$[elem].status": "active",
            "members.$[elem].joinedAt": new Date(),
          },
          $unset: {
            "members.$[elem].inviteToken": "",
            "members.$[elem].inviteExpiresAt": "",
          },
        },
        {
          arrayFilters: [
            {
              $or: [{ "elem.userId": userEmail }, { "elem.email": userEmail }],
            },
          ],
        }
      );
    }
    redirect(`/${workspace._id}`);
  }

  redirect("/onboarding/create-workspace");
}
