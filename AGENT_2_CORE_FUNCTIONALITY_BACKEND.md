# Agent 2: Core Functionality & Backend Architecture Tasks

---

## 1. Agent Scope & Mission
**Agent 2 (Backend & Core Functionality)** is responsible for business logic execution, Server Actions, Next.js API route handlers, authentication flows, two-level permission enforcement, mutation pipelines, real-time SSE stream dispatchers, and notification fan-out triggers.

**Core Tech Stack:** Next.js App Router (Server Actions & Route Handlers), Better Auth SDK, Zod Schema Validation, Permission Guards (`lib/permissions.ts`), Real-Time SSE Registry (`lib/sse-clients.ts`), Notification Pipeline (`lib/notifications/`).

---

## 2. Server Action & API Route Architecture

```
app/
├── api/
│   ├── auth/[...all]/route.ts             <-- Better Auth core handler
│   ├── me/
│   │   ├── notifications/
│   │   │   ├── route.ts                   <-- GET notifications, DELETE clear-all
│   │   │   ├── stream/route.ts            <-- SSE persistent stream
│   │   │   └── [id]/read/route.ts         <-- PATCH mark single read
│   │   ├── notification-preferences/      <-- GET / PATCH notification preferences
│   │   ├── push-subscriptions/            <-- POST / DELETE WebPush subscriptions
│   │   └── muted/route.ts                 <-- POST / DELETE mute space/task
│   ├── workspaces/
│   │   ├── route.ts                       <-- POST create, GET list
│   │   └── [workspaceId]/
│   │       ├── route.ts                   <-- GET, PATCH, DELETE workspace
│   │       ├── members/route.ts           <-- GET members, POST invite
│   │       ├── members/[userId]/route.ts  <-- PATCH role, DELETE remove
│   │       ├── invite-link/route.ts       <-- POST generate, DELETE revoke
│   │       └── transfer/route.ts          <-- POST transfer ownership
│   └── tasks/[taskId]/
│       ├── route.ts                       <-- GET, PATCH, DELETE task
│       └── attachments/route.ts           <-- POST upload attachment
└── actions/
    ├── auth.ts                            <-- setPasswordAction, magicLinkAction
    ├── workspace.ts                       <-- createWorkspace, inviteMember, acceptInvite
    ├── space.ts                           <-- createSpace, updateSpace, archiveSpace
    ├── list.ts                            <-- createList, updateListStatuses, reorderLists
    ├── task.ts                            <-- createTask, updateTask, moveTask, deleteTask
    ├── subtask.ts                         <-- createSubtask, toggleSubtask
    ├── comment.ts                         <-- createComment, addReaction, deleteComment
    └── sprint.ts                          <-- createSprint, startSprint, closeSprint
```

---

## 3. Detailed Task Breakdown for Agent 2

### Module 1: Authentication & Session Verification
- [ ] **Task 1.1: Better Auth Integration & Magic Link Handler**
  - Implement `/api/auth/[...all]` handler configuring Better Auth with `magic-link` and optional Google OAuth plugins.
  - Implement passwordless magic link dispatch action `sendMagicLink(email)` with 15-minute token TTL and anti-enumeration generic responses.
  - Implement token verification route `/api/auth/magic-link/verify` auto-provisioning `User` and setting `email_verified = true`.
- [ ] **Task 1.2: Session Management & Security Guards**
  - Implement `getSessionOrUnauthorized()` server helper returning `401 Unauthorized` if session is missing.
  - Implement sliding session expiration renewal on all authenticated requests.
  - Implement `revokeSession(id)` and `revokeAllOtherSessions()` server actions.

---

### Module 2: Two-Level Permission Engine & Authorization
- [ ] **Task 2.1: Permission Matrix Resolver (`lib/permissions.ts`)**
  - Implement `requireSpaceMembershipAndPermission(userId, spaceId, requiredLevel)`:
    - Rule 1: If user is Workspace `Owner` or `Admin` -> Grant immediate full access everywhere.
    - Rule 2: If Space is private and user has no `SpaceMember` record -> Return `404 Not Found`.
    - Rule 3: Evaluate user's `SpacePermission` (`Full Access` > `Edit` > `View`).
- [ ] **Task 2.2: Guest Role Restrictions & Security Policies**
  - Enforce server-side rejection (`403 Forbidden`) if an Admin attempts to grant `full_access` to a `guest` user.
  - Suppress workspace settings and member directory access for `guest` role.
- [ ] **Task 2.3: Ownership Transfer & Role Mutation Rules**
  - Implement `transferWorkspaceOwnership(targetUserId)`: Only Owner can call; demotes current owner to Admin; sets target user to Owner.
  - Implement `changeMemberRole(userId, newRole)`: Admins can only change Member/Guest roles; cannot modify Owner.

---

### Module 3: Workspace, Space & List Workflows
- [ ] **Task 3.1: Workspace Creation & Atomic Task Sequence**
  - Implement `createWorkspace(name, slug, logo)`: Creates workspace, sets creator as `Owner`, auto-generates slug, initializes `task_seq = 0`.
  - Implement `inviteMember(email, role)`: Generates 7-day UUID token, creates `WorkspaceMember(status='invited')`, enqueues invitation email.
  - Implement `acceptInvite(token)`: Validates token expiration, associates user ID, updates status to `active`, sends confirmation notification to inviter.
- [ ] **Task 3.2: Space & List Pipeline Management**
  - Implement `createSpace(name, isPrivate, members)`: Sets up project container and adds initial members.
  - Implement `createList(spaceId, name, statuses)`: Initializes custom status pipeline (`todo`, `in_progress`, `done`).
  - Implement `reorderLists(spaceId, orderedListIds)`: Updates list presentation ordering.

---

### Module 4: Task, Subtask & Sprint Business Logic
- [ ] **Task 4.1: Task Creation & Concurrency-Safe Sequence Increment**
  - Implement `createTask(data)`:
    - Atomically increments `Workspace.task_seq` inside transaction to generate sequential `#number`.
    - Automatically adds task creator and assignees to `TaskWatcher`.
    - Triggers `createNotifications()` for all new assignees.
    - Emits `refreshWorkspace(workspaceId)`.
- [ ] **Task 4.2: Task Mutation & Field Updates**
  - Implement `updateTask(taskId, updates)`: Validates permissions, writes change to database, writes immutable `ActivityLog` record, triggers status/due-date notification.
  - Implement `moveTask(taskId, targetListId, targetStatusId, newPosition)`: Handles cross-list movement and reordering.
- [ ] **Task 4.3: Subtasks, Dependencies & Checklists**
  - Implement checklist item toggle and reorder mutations.
  - Implement `createDependency(taskId, targetTaskId, type)` preventing circular dependencies (`blocking` / `waiting_on`).
- [ ] **Task 4.4: Agile Sprint Lifecycle Management**
  - Implement `createSprint(spaceId, name, goal, startDate, endDate)`.
  - Implement `startSprint(sprintId)`: Validates that no other sprint is currently active in the list.
  - Implement `closeSprint(sprintId, rolloverOption)`: Moves completed tasks to done archive and rolls incomplete tasks to Backlog or Next Sprint.

---

### Module 5: Real-Time SSE & Notification Dispatcher
- [ ] **Task 5.1: Real-Time SSE Stream Endpoint (`/api/me/notifications/stream`)**
  - Implement persistent HTTP streaming endpoint with keepalive `: ping\n\n` comments every 25 seconds.
  - Maintain in-memory client registry `registerClient(userId, controller)` and cleanup on disconnect.
  - Implement `pushToUser(userId, event)` to push real-time alerts.
- [ ] **Task 5.2: Notification Fan-Out Pipeline (`lib/notifications/create-notification.ts`)**
  - Implement fire-and-forget `createNotifications()` handler:
    - Filters out actor ID (no self-notifications).
    - Deduplicates recipients (assignee + watcher = 1 notification).
    - Checks mute table (`MutedEntity`) and recipient preferences.
    - Persists `Notification` records with 90-day expiry.
    - Dispatches SSE event and WebPush payload.
