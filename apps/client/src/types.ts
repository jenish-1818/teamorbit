export type User = {
  id: string;
  name: string;
  email: string;
  picture: string;
};

export type Workspace = {
  _id: string;
  name: string;
  logo: string;
  owner: string;
  members: string[];
};

export type Project = {
  _id: string;
  name: string;
  color: string;
  workspace: string;
  lists: string[];
  sprints: string[];
};

export type TaskComment = {
  _id: string;
  user: string;
  name: string;
  text: string;
  createdAt: string;
};

export type TaskAttachment = {
  _id: string;
  name: string;
  mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
  size: number;
};

export type NewTaskAttachment = {
  name: string;
  size: number;
  dataUrl: string;
};

export type WorkspaceMember = {
  id: string;
  name: string;
  email: string;
  picture: string;
  role: "admin" | "member" | "viewer";
};

export type AppNotification = {
  _id: string;
  workspace: string;
  type: "assigned" | "task_created" | "comment" | "joined" | "member_request" | "request_approved" | "request_rejected" | "role_updated";
  message: string;
  createdAt: string;
  readAt: string | null;
  task: { _id: string; name: string; project: string } | null;
  canReview: boolean;
  memberRequest: {
    _id: string;
    email: string;
    name: string;
    reason: string;
    status: "pending" | "approved" | "rejected";
    role: "admin" | "member" | "viewer";
    memberId: string | null;
    inviteRequired: boolean;
    requestedBy: { name: string } | null;
  } | null;
};

export type Task = {
  _id: string;
  name: string;
  status: "todo" | "in_progress" | "review" | "done";
  priority: "none" | "low" | "normal" | "high" | "urgent";
  recurrence: "none" | "daily" | "weekly" | "monthly";
  assignee: string | null;
  startDate: string | null;
  dueDate: string | null;
  tags: string[];
  description: string;
  attachments: TaskAttachment[];
  comments: TaskComment[];
  dependencies: string[];
  parentTask: string | null;
  project: string;
  workspace: string;
  listName: string;
  sprint: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type NewTaskDetails = {
  status?: Task["status"];
  priority?: Task["priority"];
  assignee?: string | null;
  startDate?: string | null;
  dueDate?: string | null;
  tags?: string[];
  description?: string;
  attachments?: NewTaskAttachment[];
};

export type AuthState = {
  user: User | null;
  googleConfigured: boolean;
  passwordResetConfigured: boolean;
};
