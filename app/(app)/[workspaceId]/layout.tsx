import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { workspacesCol } from "@/lib/db/collections";
import { SSEListener } from "@/lib/../components/notifications/SSEListener";

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { workspaceId } = await params;
  const col = await workspacesCol();
  const workspace = await col.findOne({ _id: workspaceId });

  // If workspace not found or user is not a member, redirect to root
  if (!workspace || !workspace.members?.some((m) => m.userId === session.user.id)) {
    // Check if user has any other workspace
    const userWorkspace = await col.findOne({ "members.userId": session.user.id });
    if (userWorkspace) {
      redirect(`/${userWorkspace._id}`);
    } else {
      redirect("/onboarding/create-workspace");
    }
  }

  return (
    <div className="flex-1 flex flex-col min-h-full">
      <SSEListener workspaceId={workspaceId} />
      {children}
    </div>
  );
}
