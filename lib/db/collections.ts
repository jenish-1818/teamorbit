import clientPromise from "./mongodb";
import type { Db, Collection } from "mongodb";
import type {
  IWorkspace,
  ISpace,
  ITask,
  IComment,
  IActivityLog,
  INotification,
  INotificationPreference,
  IMutedEntity,
  ISprint,
  IPushSubscription,
} from "./models";

export async function getDb(): Promise<Db> {
  const client = await clientPromise;
  return client.db();
}

// ─── Typed collection accessors ───────────────────────────────────────────────

export async function workspacesCol(): Promise<Collection<IWorkspace>> {
  const db = await getDb();
  return db.collection<IWorkspace>("workspaces");
}

export async function spacesCol(): Promise<Collection<ISpace>> {
  const db = await getDb();
  return db.collection<ISpace>("spaces");
}

export async function tasksCol(): Promise<Collection<ITask>> {
  const db = await getDb();
  return db.collection<ITask>("tasks");
}

export async function commentsCol(): Promise<Collection<IComment>> {
  const db = await getDb();
  return db.collection<IComment>("comments");
}

export async function activityLogsCol(): Promise<Collection<IActivityLog>> {
  const db = await getDb();
  return db.collection<IActivityLog>("activity_logs");
}

export async function notificationsCol(): Promise<Collection<INotification>> {
  const db = await getDb();
  return db.collection<INotification>("notifications");
}

export async function notificationPrefsCol(): Promise<
  Collection<INotificationPreference>
> {
  const db = await getDb();
  return db.collection<INotificationPreference>("notification_preferences");
}

export async function mutedEntitiesCol(): Promise<Collection<IMutedEntity>> {
  const db = await getDb();
  return db.collection<IMutedEntity>("muted_entities");
}

export async function sprintsCol(): Promise<Collection<ISprint>> {
  const db = await getDb();
  return db.collection<ISprint>("sprints");
}

export async function pushSubscriptionsCol(): Promise<
  Collection<IPushSubscription>
> {
  const db = await getDb();
  return db.collection<IPushSubscription>("push_subscriptions");
}
