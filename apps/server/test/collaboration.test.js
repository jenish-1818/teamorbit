import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import net from "node:net";
import { after, before, test } from "node:test";
import mongoose from "mongoose";
import { setTimeout as delay } from "node:timers/promises";

const mongoUrl = new URL(process.env.MONGODB_TEST_URI || "mongodb://127.0.0.1:27017");
mongoUrl.pathname = `/teamorbit_test_${process.pid}`;
const mongoUri = mongoUrl.toString();
let server;
let baseUrl;

async function clearTestDatabase() {
  const connection = await mongoose.createConnection(mongoUri).asPromise();
  await connection.dropDatabase();
  await connection.close();
}

async function findAvailablePort() {
  const listener = net.createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  await new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function request(path, { method = "GET", body, cookie, expected } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = response.status === 204 ? null : await response.json();
  if (expected !== undefined) {
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
  } else {
    assert.ok(response.ok, `${method} ${path}: ${response.status} ${JSON.stringify(data)}`);
  }
  return {
    data,
    cookie: response.headers.get("set-cookie")?.split(";")[0],
  };
}

async function signup(name, suffix) {
  const result = await request("/api/auth/signup", {
    method: "POST",
    body: { name, email: `test-${name}-${suffix}@example.invalid`, password: "temporary-password-123" },
    expected: 201,
  });
  return { ...result.data, cookie: result.cookie };
}

before(async () => {
  await clearTestDatabase();
  const port = await findAvailablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["src/index.js"], {
    cwd: new URL("..", import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: "test",
      PORT: String(port),
      MONGODB_URI: mongoUri,
      SESSION_SECRET: "test-only-session-secret-long-enough-for-express",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
      FRONTEND_URL: "http://127.0.0.1:5173",
    },
    stdio: "ignore",
  });

  for (let attempt = 0; attempt < 50; attempt++) {
    if (server.exitCode !== null) throw new Error("The collaboration test API exited before becoming ready.");
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {
      await delay(200);
    }
  }
  throw new Error("The collaboration test API did not become ready; check MongoDB availability.");
});

after(async () => {
  if (server && server.exitCode === null) {
    server.kill("SIGTERM");
    await once(server, "exit");
  }
  await clearTestDatabase();
});

test("production configuration rejects a local MongoDB URI", () => {
  const result = spawnSync(process.execPath, ["--input-type=module", "-e", "await import('./src/app.js')"], {
    cwd: new URL("..", import.meta.url),
    env: {
      ...process.env,
      NODE_ENV: "production",
      VERCEL: "",
      VERCEL_ENV: "",
      MONGODB_URI: "mongodb://127.0.0.1:27017/teamorbit",
      SESSION_SECRET: "test-only-session-secret-long-enough-for-express",
    },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /MONGODB_URI must use a hosted database in production/);
});

test("invite links grant workspace access and collaboration events notify members", async () => {
  const suffix = `${process.pid}-${Date.now()}`;
  const owner = await signup("owner", suffix);
  const workspace = (await request("/api/workspaces", {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "Collaboration test", logo: "🚀" },
    expected: 201,
  })).data;
  const project = (await request(`/api/workspaces/${workspace._id}/projects`, {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "Test project", color: "#6366f1" },
    expected: 201,
  })).data;
  const invitation = (await request(`/api/workspaces/${workspace._id}/invitations`, {
    method: "POST",
    cookie: owner.cookie,
    body: {},
    expected: 201,
  })).data;
  const token = new URL(invitation.url).searchParams.get("invite");
  assert.ok(token);
  assert.ok(Date.parse(invitation.expiresAt) > Date.now());

  const member = await signup("member", suffix);
  await request("/api/invitations/accept", {
    method: "POST",
    cookie: member.cookie,
    body: { token },
    expected: 200,
  });
  const memberWorkspaces = (await request("/api/workspaces", { cookie: member.cookie })).data;
  assert.ok(memberWorkspaces.some((item) => item._id === workspace._id));
  const sharedProjects = (await request(`/api/workspaces/${workspace._id}/projects`, { cookie: member.cookie })).data;
  assert.ok(sharedProjects.some((item) => item._id === project._id));
  await request(`/api/workspaces/${workspace._id}/invitations`, {
    method: "POST",
    cookie: member.cookie,
    body: {},
    expected: 403,
  });

  const task = (await request(`/api/projects/${project._id}/tasks`, {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "Recurring task", listName: "List", sprint: "" },
    expected: 201,
  })).data;
  await request(`/api/tasks/${task._id}`, {
    method: "PATCH",
    cookie: owner.cookie,
    body: { assignee: member.user.id, recurrence: "monthly", dueDate: "2026-01-31" },
  });
  let notifications = (await request("/api/notifications", { cookie: member.cookie })).data;
  assert.ok(notifications.notifications.some((item) => item.type === "assigned"));

  await request(`/api/tasks/${task._id}/comments`, {
    method: "POST",
    cookie: owner.cookie,
    body: { text: "Please review this" },
    expected: 201,
  });
  notifications = (await request("/api/notifications", { cookie: member.cookie })).data;
  assert.ok(notifications.notifications.some((item) => item.type === "comment"));

  await request(`/api/tasks/${task._id}`, {
    method: "PATCH",
    cookie: owner.cookie,
    body: { status: "done" },
  });
  const tasks = (await request(`/api/projects/${project._id}/tasks`, { cookie: member.cookie })).data;
  const nextOccurrence = tasks.find((item) => item.recurrenceSource === task._id);
  assert.equal(nextOccurrence?.dueDate?.slice(0, 10), "2026-02-28");

  await request("/api/notifications/read-all", {
    method: "POST",
    cookie: member.cookie,
    expected: 204,
  });
  assert.equal((await request("/api/notifications", { cookie: member.cookie })).data.unreadCount, 0);

  const otherUser = await signup("other", suffix);
  await request("/api/invitations/accept", {
    method: "POST",
    cookie: otherUser.cookie,
    body: { token },
    expected: 410,
  });
});

test("workspace roles are enforced and member additions require Admin approval", async () => {
  const suffix = `${process.pid}-${Date.now()}-rbac`;
  const owner = await signup("owner", suffix);
  const workspace = (await request("/api/workspaces", {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "RBAC test", logo: "🔒" },
    expected: 201,
  })).data;
  const project = (await request(`/api/workspaces/${workspace._id}/projects`, {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "RBAC project", color: "#6366f1" },
    expected: 201,
  })).data;
  const task = (await request(`/api/projects/${project._id}/tasks`, {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "Protected task", listName: "List", sprint: "" },
    expected: 201,
  })).data;

  async function addUser(name, role) {
    const invitation = (await request(`/api/workspaces/${workspace._id}/invitations`, {
      method: "POST",
      cookie: owner.cookie,
      body: { role },
      expected: 201,
    })).data;
    const user = await signup(name, suffix);
    await request("/api/invitations/accept", {
      method: "POST",
      cookie: user.cookie,
      body: { token: new URL(invitation.url).searchParams.get("invite") },
      expected: 200,
    });
    return user;
  }

  const member = await addUser("member", "member");
  const viewer = await addUser("viewer", "viewer");
  const createdTask = (await request(`/api/projects/${project._id}/tasks`, {
    method: "POST",
    cookie: member.cookie,
    body: {
      name: "Member-created task",
      listName: "List",
      sprint: "",
      status: "review",
      priority: "high",
      assignee: viewer.user.id,
      startDate: "2026-04-15",
      dueDate: "2026-04-20",
      tags: ["qa"],
      description: "Verify the release checklist.",
      attachments: [{
        name: "release.png",
        dataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lS8AAAAASUVORK5CYII=",
      }],
    },
    expected: 201,
  })).data;
  assert.equal(createdTask.status, "review");
  assert.equal(createdTask.priority, "high");
  assert.equal(createdTask.assignee, viewer.user.id);
  assert.equal(createdTask.startDate.slice(0, 10), "2026-04-15");
  assert.deepEqual(createdTask.tags, ["qa"]);
  assert.equal(createdTask.description, "Verify the release checklist.");
  assert.equal(createdTask.attachments[0].name, "release.png");
  assert.equal(createdTask.attachments[0].mimeType, "image/png");
  assert.equal("data" in createdTask.attachments[0], false);
  const imageResponse = await fetch(`${baseUrl}/api/tasks/${createdTask._id}/attachments/${createdTask.attachments[0]._id}`, {
    headers: { Cookie: viewer.cookie },
  });
  assert.equal(imageResponse.status, 200);
  assert.equal(imageResponse.headers.get("content-type"), "image/png");
  assert.equal((await imageResponse.arrayBuffer()).byteLength, createdTask.attachments[0].size);
  const assignmentNotifications = (await request("/api/notifications", { cookie: viewer.cookie })).data.notifications;
  assert.ok(assignmentNotifications.some((item) => item.type === "assigned" && item.task?._id === createdTask._id));
  const creationNotifications = (await request("/api/notifications", { cookie: owner.cookie })).data.notifications;
  assert.ok(creationNotifications.some((item) => item.type === "task_created" && item.task?._id === createdTask._id));
  await request(`/api/projects/${project._id}/tasks`, {
    method: "POST",
    cookie: member.cookie,
    body: {
      name: "Invalid image task",
      listName: "List",
      sprint: "",
      attachments: [{ name: "bad.png", dataUrl: "data:image/png;base64,SGVsbG8=" }],
    },
    expected: 400,
  });

  await request(`/api/tasks/${task._id}`, {
    method: "PATCH",
    cookie: member.cookie,
    body: { name: "Unauthorized title edit" },
    expected: 403,
  });
  await request(`/api/projects/${project._id}/lists`, {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "Member move list" },
    expected: 201,
  });
  await request(`/api/projects/${project._id}/sprints`, {
    method: "POST",
    cookie: owner.cookie,
    body: { name: "Member move sprint" },
    expected: 201,
  });
  await request(`/api/tasks/${task._id}`, {
    method: "PATCH",
    cookie: member.cookie,
    body: { status: "in_progress", listName: "Member move list", sprint: "Member move sprint" },
    expected: 200,
  });
  await request(`/api/tasks/${createdTask._id}`, {
    method: "DELETE",
    cookie: member.cookie,
    expected: 204,
  });
  await request(`/api/workspaces/${workspace._id}/projects`, {
    method: "POST",
    cookie: member.cookie,
    body: { name: "No project", color: "#6366f1" },
    expected: 403,
  });
  await request(`/api/workspaces/${workspace._id}/invitations`, {
    method: "POST",
    cookie: member.cookie,
    body: { role: "member" },
    expected: 403,
  });
  await request(`/api/workspaces/${workspace._id}/members/${viewer.user.id}`, {
    method: "DELETE",
    cookie: member.cookie,
    expected: 403,
  });
  await request(`/api/tasks/${task._id}/comments`, {
    method: "POST",
    cookie: member.cookie,
    body: { text: "Not allowed" },
    expected: 403,
  });
  await request(`/api/projects/${project._id}/lists`, {
    method: "POST",
    cookie: member.cookie,
    body: { name: "Forbidden list" },
    expected: 403,
  });
  await request(`/api/workspaces/${workspace._id}/members/${viewer.user.id}/role`, {
    method: "PUT",
    cookie: viewer.cookie,
    body: { role: "admin" },
    expected: 403,
  });

  await request(`/api/tasks/${task._id}`, {
    method: "PATCH",
    cookie: viewer.cookie,
    body: { status: "done" },
    expected: 403,
  });
  await request(`/api/tasks/${task._id}`, {
    method: "DELETE",
    cookie: viewer.cookie,
    expected: 403,
  });
  await request(`/api/projects/${project._id}/tasks`, {
    method: "POST",
    cookie: viewer.cookie,
    body: { name: "Viewer task", listName: "List", sprint: "" },
    expected: 403,
  });
  const addedTaskRequest = await request(`/api/workspaces/${workspace._id}/member-requests`, {
    method: "POST",
    cookie: viewer.cookie,
    body: {
      email: `test-request-target-${suffix}@example.invalid`,
      name: "Request target",
      reason: "Needs project access",
    },
    expected: 201,
  });
  const requestId = addedTaskRequest.data.request._id;
  const ownerNotifications = (await request("/api/notifications", { cookie: owner.cookie })).data.notifications;
  assert.ok(ownerNotifications.some((item) =>
    item.type === "member_request" && item.memberRequest?._id === requestId && item.canReview,
  ));
  await request(`/api/member-requests/${requestId}`, {
    method: "PATCH",
    cookie: viewer.cookie,
    body: { action: "accept", role: "member" },
    expected: 403,
  });

  const approved = (await request(`/api/member-requests/${requestId}`, {
    method: "PATCH",
    cookie: owner.cookie,
    body: { action: "accept", role: "member" },
    expected: 200,
  })).data;
  assert.equal(approved.memberAdded, false);
  assert.ok(approved.inviteUrl);
  const target = await signup("request-target", suffix);
  const targetToken = new URL(approved.inviteUrl).searchParams.get("invite");
  await request("/api/invitations/accept", {
    method: "POST",
    cookie: viewer.cookie,
    body: { token: targetToken },
    expected: 403,
  });
  await request("/api/invitations/accept", {
    method: "POST",
    cookie: target.cookie,
    body: { token: targetToken },
    expected: 200,
  });
  const targetWorkspaces = (await request("/api/workspaces", { cookie: target.cookie })).data;
  assert.ok(targetWorkspaces.some((item) => item._id === workspace._id));
  const members = (await request(`/api/workspaces/${workspace._id}/members`, { cookie: member.cookie })).data;
  assert.equal(members.find((item) => item.id === target.user.id)?.role, "member");

  await request(`/api/workspaces/${workspace._id}/members/${target.user.id}/role`, {
    method: "PUT",
    cookie: member.cookie,
    body: { role: "admin" },
    expected: 200,
  });
  await request(`/api/workspaces/${workspace._id}/projects`, {
    method: "POST",
    cookie: target.cookie,
    body: { name: "Admin-created project", color: "#3b82f6" },
    expected: 201,
  });

  const registeredUser = await signup("already-added", suffix);
  const registeredRequest = (await request(`/api/workspaces/${workspace._id}/member-requests`, {
    method: "POST",
    cookie: viewer.cookie,
    body: { email: registeredUser.user.email, name: registeredUser.user.name },
    expected: 201,
  })).data.request;
  const registeredApproval = (await request(`/api/member-requests/${registeredRequest._id}`, {
    method: "PATCH",
    cookie: owner.cookie,
    body: { action: "accept", role: "viewer" },
    expected: 200,
  })).data;
  assert.equal(registeredApproval.memberAdded, true);
  assert.equal(registeredApproval.inviteUrl, null);
  assert.ok((await request("/api/workspaces", { cookie: registeredUser.cookie })).data.some((item) => item._id === workspace._id));

  const rejectedRequest = (await request(`/api/workspaces/${workspace._id}/member-requests`, {
    method: "POST",
    cookie: viewer.cookie,
    body: { email: `test-rejected-target-${suffix}@example.invalid`, name: "Rejected target" },
    expected: 201,
  })).data.request;
  await request(`/api/member-requests/${rejectedRequest._id}`, {
    method: "PATCH",
    cookie: owner.cookie,
    body: { action: "reject" },
    expected: 200,
  });
  const viewerNotifications = (await request("/api/notifications", { cookie: viewer.cookie })).data.notifications;
  assert.ok(viewerNotifications.some((item) => item.type === "request_rejected" && item.memberRequest?._id === rejectedRequest._id));
  await request(`/api/member-requests/${rejectedRequest._id}`, {
    method: "PATCH",
    cookie: owner.cookie,
    body: { action: "accept", role: "member" },
    expected: 409,
  });

  await request(`/api/workspaces/${workspace._id}/members/${viewer.user.id}`, {
    method: "DELETE",
    cookie: owner.cookie,
    expected: 204,
  });
  await request(`/api/workspaces/${workspace._id}/members/${owner.user.id}`, {
    method: "DELETE",
    cookie: owner.cookie,
    expected: 400,
  });
  const viewerWorkspaces = (await request("/api/workspaces", { cookie: viewer.cookie })).data;
  assert.ok(!viewerWorkspaces.some((item) => item._id === workspace._id));
});

test("Google OAuth reports missing configuration and password sessions can log out", async () => {
  const anonymousAuth = (await request("/api/auth/me")).data;
  assert.equal(anonymousAuth.user, null);
  assert.equal(anonymousAuth.googleConfigured, false);

  const googleStart = await fetch(`${baseUrl}/auth/google`);
  assert.equal(googleStart.status, 503);
  assert.match(await googleStart.text(), /Google sign-in is not configured/);
  const googleCallback = await fetch(`${baseUrl}/auth/google/callback`, { redirect: "manual" });
  assert.equal(googleCallback.status, 302);
  assert.equal(new URL(googleCallback.headers.get("location")).searchParams.get("auth"), "not-configured");

  const suffix = `${process.pid}-${Date.now()}-auth`;
  const account = await signup("auth-flow", suffix);
  await request("/auth/logout", { method: "POST", cookie: account.cookie, expected: 204 });
  const loggedIn = await request("/api/auth/login", {
    method: "POST",
    body: { email: account.user.email, password: "temporary-password-123" },
    expected: 200,
  });
  assert.equal(loggedIn.data.user.id, account.user.id);
  await request("/auth/logout", { method: "POST", cookie: loggedIn.cookie, expected: 204 });
  await request("/api/workspaces", { expected: 401 });
});
