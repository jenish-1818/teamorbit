import {
  workspacesCol,
  spacesCol,
  tasksCol,
  commentsCol,
  activityLogsCol,
  notificationsCol,
  sprintsCol,
} from "@/lib/db/collections";

export async function handleWorkspaceDelete(data: { workspaceId: string }) {
  const { workspaceId } = data;
  console.log(`[Worker] Starting cascade deletion for workspace: ${workspaceId}`);

  const [wsCol, spCol, tCol, cCol, actCol, notifCol, sprCol] = await Promise.all([
    workspacesCol(),
    spacesCol(),
    tasksCol(),
    commentsCol(),
    activityLogsCol(),
    notificationsCol(),
    sprintsCol(),
  ]);

  // 1. Delete comments for workspace tasks
  await cCol.deleteMany({ workspaceId });

  // 2. Delete tasks
  await tCol.deleteMany({ workspaceId });

  // 3. Delete sprints
  await sprCol.deleteMany({ workspaceId });

  // 4. Delete spaces
  await spCol.deleteMany({ workspaceId });

  // 5. Delete activity logs and notifications
  await actCol.deleteMany({ workspaceId });
  await notifCol.deleteMany({ workspaceId });

  // 6. Delete workspace document
  await wsCol.deleteOne({ _id: workspaceId });

  console.log(`[Worker] Cascade deletion finished for workspace: ${workspaceId}`);
}
