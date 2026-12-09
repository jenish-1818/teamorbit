import { MongoClient } from "mongodb";
import fs from "fs";
import path from "path";

// Load environment variables from .env / .env.local if not set
function loadEnv() {
  const envFiles = [".env.local", ".env"];
  for (const file of envFiles) {
    const envPath = path.resolve(process.cwd(), file);
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, "utf-8");
      for (const line of content.split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx !== -1) {
          const key = trimmed.slice(0, eqIdx).trim();
          const val = trimmed.slice(eqIdx + 1).trim();
          if (!process.env[key]) {
            process.env[key] = val;
          }
        }
      }
    }
  }
}

loadEnv();

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/teamOrbit";

async function resetDb() {
  console.log(`Connecting to MongoDB at ${uri}...`);
  const client = new MongoClient(uri);
  await client.connect();

  const db = client.db();
  console.log(`Dropping database: ${db.databaseName}...`);
  await db.dropDatabase();
  console.log(`Database ${db.databaseName} dropped successfully.`);

  // Re-create indexes
  console.log("Re-creating indexes...");
  await db.collection("workspaces").createIndexes([
    { key: { slug: 1 }, unique: true },
    { key: { "members.userId": 1 } },
    { key: { "members.inviteToken": 1 }, sparse: true },
    { key: { "inviteLinks.code": 1 }, sparse: true },
  ]);

  await db.collection("spaces").createIndexes([
    { key: { workspaceId: 1, isArchived: 1 } },
    { key: { "members.userId": 1 } },
  ]);

  await db.collection("tasks").createIndexes([
    { key: { workspaceId: 1, listId: 1, isArchived: 1 } },
    { key: { workspaceId: 1, spaceId: 1, isArchived: 1 } },
    { key: { workspaceId: 1, sprintId: 1 } },
    { key: { assigneeIds: 1, dueDateEnd: 1 } },
    { key: { workspaceId: 1, seqNumber: 1 } },
    {
      key: { title: "text", description: "text" },
      weights: { title: 10, description: 5 },
      name: "task_text_search",
    },
  ]);

  await db.collection("comments").createIndexes([
    { key: { taskId: 1, createdAt: 1 } },
  ]);

  await db.collection("activity_logs").createIndexes([
    { key: { entityId: 1, createdAt: -1 } },
    { key: { workspaceId: 1, createdAt: -1 } },
  ]);

  await db.collection("notifications").createIndexes([
    { key: { recipientId: 1, isRead: 1, createdAt: -1 } },
    { key: { expiresAt: 1 }, expireAfterSeconds: 0 },
  ]);

  await db.collection("sprints").createIndexes([
    { key: { workspaceId: 1, spaceId: 1, status: 1 } },
  ]);

  await db.collection("push_subscriptions").createIndexes([
    { key: { userId: 1 } },
    { key: { endpoint: 1 }, unique: true },
  ]);

  await db.collection("muted_entities").createIndexes([
    { key: { userId: 1, entityId: 1 }, unique: true },
  ]);

  console.log("Indexes re-created successfully.");
  await client.close();
  console.log("Database reset complete!");
}

resetDb().catch((err) => {
  console.error("Error resetting database:", err);
  process.exit(1);
});
