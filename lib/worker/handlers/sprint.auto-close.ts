import { sprintsCol, tasksCol } from "@/lib/db/collections";

export async function handleSprintAutoClose() {
  console.log("[Worker] Running scheduled sprint auto-close check...");
  const sCol = await sprintsCol();
  const tCol = await tasksCol();

  const now = new Date();
  const expiredSprints = await sCol
    .find({
      status: "active",
      endDate: { $lt: now },
    })
    .toArray();

  for (const sprint of expiredSprints) {
    console.log(`[Worker] Auto-closing expired sprint: ${sprint.name} (${sprint._id})`);

    await sCol.updateOne(
      { _id: sprint._id },
      { $set: { status: "closed", completedAt: now, updatedAt: now } }
    );

    // Roll incomplete tasks back to backlog
    await tCol.updateMany(
      { sprintId: sprint._id, statusId: { $ne: "done" } },
      { $unset: { sprintId: "" }, $set: { updatedAt: now } }
    );
  }
}
