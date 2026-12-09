import type { AppNotification, AuthState, NewTaskDetails, Project, Task, User, Workspace, WorkspaceMember } from "./types";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new Error("Could not reach the TeamOrbit API. Make sure the API server is running.");
  }

  if (response.status === 204) return undefined as T;
  const body = await response.text();
  let data: (T & { error?: string }) | undefined;
  if (body.trim()) {
    try {
      data = JSON.parse(body) as T & { error?: string };
    } catch {
      throw new Error(`The TeamOrbit API returned an invalid response (HTTP ${response.status}).`);
    }
  }
  if (!response.ok) throw new Error(data?.error || `The request failed (HTTP ${response.status}).`);
  if (data === undefined) throw new Error(`The TeamOrbit API returned an empty response (HTTP ${response.status}).`);
  return data;
}

const json = (body: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body) });

export const api = {
  auth: () => request<AuthState>("/api/auth/me"),
  signup: (name: string, email: string, password: string) =>
    request<{ user: User }>("/api/auth/signup", json({ name, email, password })),
  login: (email: string, password: string) =>
    request<{ user: User }>("/api/auth/login", json({ email, password })),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  requestPasswordReset: (email: string) =>
    request<{ message: string }>("/api/auth/password-reset", json({ email })),
  resetPassword: (token: string, password: string) =>
    request<{ message: string }>("/api/auth/password-reset/confirm", json({ token, password })),
  workspaces: () => request<Workspace[]>("/api/workspaces"),
  workspaceMembers: (workspaceId: string) =>
    request<WorkspaceMember[]>(`/api/workspaces/${workspaceId}/members`),
  createInvitation: (workspaceId: string, role: WorkspaceMember["role"], email = "") =>
    request<{ url: string; expiresAt: string }>(`/api/workspaces/${workspaceId}/invitations`, json({ role, email })),
  acceptInvitation: (token: string) =>
    request<{ workspace: Workspace }>("/api/invitations/accept", json({ token })),
  requestMember: (workspaceId: string, email: string, name: string, reason: string) =>
    request<{ request: { _id: string; status: string } }>(`/api/workspaces/${workspaceId}/member-requests`, json({ email, name, reason })),
  reviewMemberRequest: (requestId: string, action: "accept" | "reject", role?: WorkspaceMember["role"]) =>
    request<{
      request: {
        _id: string;
        status: string;
        role: WorkspaceMember["role"];
        memberId: string | null;
        inviteRequired: boolean;
      };
      memberAdded: boolean;
      inviteUrl: string | null;
    }>(
      `/api/member-requests/${requestId}`,
      { method: "PATCH", body: JSON.stringify({ action, role }) },
    ),
  createMemberRequestInvitation: (requestId: string) =>
    request<{ url: string; expiresAt: string }>(`/api/member-requests/${requestId}/invitation`, json({})),
  updateMemberRole: (workspaceId: string, memberId: string, role: WorkspaceMember["role"]) =>
    request<{ id: string; name: string; role: WorkspaceMember["role"] }>(
      `/api/workspaces/${workspaceId}/members/${memberId}/role`,
      { method: "PUT", body: JSON.stringify({ role }) },
    ),
  removeMember: (workspaceId: string, memberId: string) =>
    request<void>(`/api/workspaces/${workspaceId}/members/${memberId}`, { method: "DELETE" }),
  notifications: () =>
    request<{ notifications: AppNotification[]; unreadCount: number }>("/api/notifications"),
  markNotificationRead: (notificationId: string) =>
    request<AppNotification>(`/api/notifications/${notificationId}/read`, { method: "PATCH", body: "{}" }),
  markAllNotificationsRead: () =>
    request<void>("/api/notifications/read-all", { method: "POST" }),
  createWorkspace: (name: string, logo: string) =>
    request<Workspace>("/api/workspaces", json({ name, logo })),
  projects: (workspaceId: string) =>
    request<Project[]>(`/api/workspaces/${workspaceId}/projects`),
  createProject: (workspaceId: string, name: string, color: string) =>
    request<Project>(`/api/workspaces/${workspaceId}/projects`, json({ name, color })),
  tasks: (projectId: string) => request<Task[]>(`/api/projects/${projectId}/tasks`),
  createTask: (projectId: string, name: string, listName: string, sprint: string, details: NewTaskDetails = {}) =>
    request<Task>(`/api/projects/${projectId}/tasks`, json({ name, listName, sprint, ...details })),
  updateTask: (taskId: string, patch: Partial<Task>) =>
    request<Task>(`/api/tasks/${taskId}`, { method: "PATCH", body: JSON.stringify(patch) }),
  deleteTask: (taskId: string) => request<void>(`/api/tasks/${taskId}`, { method: "DELETE" }),
  addComment: (taskId: string, text: string) =>
    request<Task>(`/api/tasks/${taskId}/comments`, json({ text })),
  addSubtask: (taskId: string, name: string) =>
    request<Task>(`/api/tasks/${taskId}/subtasks`, json({ name })),
  setDependencies: (taskId: string, dependencies: string[]) =>
    request<Task>(`/api/tasks/${taskId}/dependencies`, {
      method: "PUT",
      body: JSON.stringify({ dependencies }),
    }),
  createList: (projectId: string, name: string) =>
    request<Project>(`/api/projects/${projectId}/lists`, json({ name })),
  createSprint: (projectId: string, name: string) =>
    request<Project>(`/api/projects/${projectId}/sprints`, json({ name })),
};
