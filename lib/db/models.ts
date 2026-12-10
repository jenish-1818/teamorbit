// =============================================
// TeamOrbit — MongoDB Collection Interfaces
// Based on SYSTEM_WORKFLOWS_AND_MONGODB_SPEC.md
// =============================================

// ─── Workspaces ───────────────────────────────────────────────────────────────

export interface IWorkspaceMember {
  userId: string;
  email?: string;
  name?: string;
  avatar?: string;
  role: "owner" | "admin" | "member" | "guest";
  status?: "active" | "invited";
  inviteToken?: string;
  inviteExpiresAt?: Date;
  joinedAt?: Date;
}

export interface IInviteLink {
  code: string;
  role: "member" | "guest";
  createdBy: string;
  createdAt: Date;
  expiresAt?: Date;
  isActive: boolean;
}

export interface IWorkspace {
  _id: string;
  name: string;
  slug: string;
  logoUrl?: string;
  logoEmoji?: string;
  ownerId?: string;
  plan?: string;
  settings?: Record<string, any>;
  storageUsedBytes?: number;
  status: "active" | "deleting";
  taskSeq: number; // atomically incremented for each task
  members: IWorkspaceMember[];
  inviteLinks?: IInviteLink[];
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Spaces ───────────────────────────────────────────────────────────────────

export interface ISpaceMember {
  userId: string;
  permission: "full_access" | "edit" | "view";
  joinedAt?: Date;
}

export interface IListStatus {
  _id: string;
  name: string;
  color: string;
  category?: "todo" | "in_progress" | "done" | "cancelled";
  type?: "todo" | "in_progress" | "review" | "done" | "cancelled";
  order: number;
}

export type ITaskStatus = IListStatus;

export interface IList {
  _id: string;
  name: string;
  folderId?: string;
  order: number;
  statuses: IListStatus[];
}

export interface IFolder {
  _id: string;
  name: string;
  order: number;
}

export interface ISpace {
  _id: string;
  workspaceId: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  isPrivate: boolean;
  isArchived: boolean;
  members: ISpaceMember[];
  folders: IFolder[];
  lists: IList[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export interface IChecklistItem {
  _id: string;
  title: string;
  isDone: boolean;
  order: number;
}

export interface IChecklist {
  _id: string;
  title: string;
  order: number;
  items: IChecklistItem[];
}

export interface IAttachment {
  _id: string;
  storageKey: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedBy: string;
  uploadedAt: Date;
}

export interface ITaskDependency {
  targetTaskId: string;
  type: "blocking" | "waiting_on" | "relates_to";
}

export interface ICustomFieldValue {
  fieldId: string;
  value: unknown;
}

export interface ISubtask {
  _id: string;
  title: string;
  statusId: string;
  assigneeId?: string;
  dueDate?: Date;
  isDone: boolean;
}

export type TaskPriority = "urgent" | "high" | "medium" | "low" | "none";

export interface ITask {
  _id: string;
  workspaceId: string;
  spaceId: string;
  listId: string;
  seqNumber: number; // e.g. 104 → displayed as #104
  title: string;
  description?: string;
  statusId: string;
  priority: TaskPriority;
  storyPoints?: number;
  sprintId?: string;
  reporterId: string;
  assigneeIds: string[];
  watcherIds: string[];
  dueDateStart?: Date;
  dueDateEnd?: Date;
  dueDate?: Date;
  status?: string;
  tags: string[];
  order: number;

  // Embedded sub-structures (single-document retrieval)
  checklists: IChecklist[];
  attachments: IAttachment[];
  dependencies: ITaskDependency[];
  customFieldValues: ICustomFieldValue[];
  subtasks: ISubtask[];

  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Comments ─────────────────────────────────────────────────────────────────

export interface ICommentReaction {
  emoji: string;
  userIds: string[];
}

export interface IComment {
  _id: string;
  taskId: string;
  workspaceId: string;
  authorId: string;
  content: string; // rich text / markdown
  reactions: ICommentReaction[];
  parentId?: string; // for reply threads
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Activity Logs ────────────────────────────────────────────────────────────

export type ActivityTrigger =
  | "task_created"
  | "task_updated"
  | "status_changed"
  | "priority_changed"
  | "due_date_updated"
  | "assignee_added"
  | "assignee_removed"
  | "comment_added"
  | "attachment_added"
  | "checklist_completed"
  | "subtask_completed"
  | "sprint_started"
  | "sprint_closed"
  | "task_moved";

export interface IActivityLog {
  _id: string;
  workspaceId: string;
  entityType: "task" | "space" | "workspace" | "sprint";
  entityId: string;
  actorId: string;
  trigger: ActivityTrigger;
  previousValue?: unknown;
  newValue?: unknown;
  meta?: Record<string, unknown>;
  createdAt: Date;
}

// ─── Notifications ────────────────────────────────────────────────────────────

export type NotificationTrigger =
  | "task_assigned"
  | "task_mentioned"
  | "comment_added"
  | "comment_mention"
  | "due_date_approaching"
  | "sprint_started"
  | "sprint_closed"
  | "invite_accepted"
  | "workspace_invite";

export interface INotification {
  _id: string;
  workspaceId: string;
  recipientId: string;
  actorId?: string;
  triggerType: NotificationTrigger;
  entityType: "task" | "comment" | "space" | "workspace" | "sprint";
  entityId: string;
  title: string;
  body?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  expiresAt: Date; // TTL index { expireAfterSeconds: 0 }
}

// ─── Notification Preferences ─────────────────────────────────────────────────

export interface INotificationPreference {
  _id: string;
  userId: string;
  workspaceId: string;
  emailMode?: "instant" | "daily_digest" | "off";
  digestTime?: string; // "08:00"
  digestTimezone?: string; // "Asia/Kolkata"
  emailNotifications?: boolean;
  pushNotifications?: boolean;
  mentionNotifications?: boolean;
  assignmentNotifications?: boolean;
  commentNotifications?: boolean;
  dueDateNotifications?: boolean;
  dailyDigest?: boolean;
  quietHoursEnabled?: boolean;
  triggers?: {
    trigger: NotificationTrigger;
    inApp: boolean;
    email: boolean;
    push: boolean;
  }[];
  updatedAt?: Date;
}

// ─── Muted Entities ───────────────────────────────────────────────────────────

export interface IMutedEntity {
  _id: string;
  userId: string;
  workspaceId?: string;
  entityType: "task" | "space" | "workspace" | "sprint" | "comment";
  entityId: string;
  mutedAt?: Date;
  createdAt?: Date;
}

// ─── Sprints ──────────────────────────────────────────────────────────────────

export interface ISprint {
  _id: string;
  workspaceId: string;
  spaceId: string;
  listId: string;
  name: string;
  goal?: string;
  status: "planning" | "active" | "completed" | "closed";
  startDate?: Date;
  endDate?: Date;
  initialStoryPoints?: number;
  burndownSnapshot?: { date: Date; remainingPoints: number }[];
  completedAt?: Date;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

// ─── Push Subscriptions ───────────────────────────────────────────────────────

export interface IPushSubscription {
  _id: string;
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  createdAt: Date;
}
