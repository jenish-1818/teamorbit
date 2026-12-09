# Kanbanica: System Workflows, Role Matrix & MongoDB Architecture Specification

---

## Table of Contents
1. [Workspace Creation & Lifecycle Workflow](#1-workspace-creation--lifecycle-workflow)
2. [User Invitation & Magic Link Flows](#2-user-invitation--magic-link-flows)
3. [Roles, Permissions & Access Control Rules](#3-roles-permissions--access-control-rules)
4. [Notification Engine & Real-Time Delivery Workflow](#4-notification-engine--real-time-delivery-workflow)
5. [End-to-End System Functionality Workflows](#5-end-to-end-system-functionality-workflows)
   - [5.1 Space & List Organization](#51-space--list-organization)
   - [5.2 Task, Subtask & Dependency Workflow](#52-task-subtask--dependency-workflow)
   - [5.3 Agile Sprint Lifecycle](#53-agile-sprint-lifecycle)
   - [5.4 Collaboration & Audit Trail](#54-collaboration--audit-trail)
   - [5.5 Real-Time Synchronization Pipeline](#55-real-time-synchronization-pipeline)
   - [5.6 Background Worker & Async Jobs](#56-background-worker--async-jobs)
6. [MongoDB Architecture & Implementation Blueprint](#6-mongodb-architecture--implementation-blueprint)
   - [6.1 Relational vs Document Paradigm Shift](#61-relational-vs-document-paradigm-shift)
   - [6.2 MongoDB Collections & Schema Design](#62-mongodb-collections--schema-design)
   - [6.3 Handling Relational Patterns in MongoDB](#63-handling-relational-patterns-in-mongodb)
   - [6.4 Atomic Sequences, Concurrency & Transactions](#64-atomic-sequences-concurrency--transactions)
   - [6.5 MongoDB Change Streams for Realtime Updates](#65-mongodb-change-streams-for-realtime-updates)
   - [6.6 Background Queue Replacement](#66-background-queue-replacement)
   - [6.7 Indexing & Query Optimization Matrix](#67-indexing--query-optimization-matrix)

---

## 1. Workspace Creation & Lifecycle Workflow

A **Workspace** is the root multi-tenant container representing an organization or team (e.g., `Acme Corp`). All spaces, lists, tasks, members, and settings are scoped to a workspace.

```
                  ┌────────────────────────────────────────┐
                  │          User Sign Up / Login          │
                  └───────────────────┬────────────────────┘
                                      │
                                      ▼
                        ┌───────────────────────────┐
                        │ Has existing Workspaces?  │
                        └─────┬───────────────┬─────┘
                           No │               │ Yes
                              ▼               ▼
                  ┌───────────────────┐  ┌─────────────────────────┐
                  │ `/onboarding`     │  │ Land on active workspace│
                  │ Create Workspace  │  │ (or Workspace Switcher) │
                  └─────────┬─────────┘  └─────────────────────────┘
                            │
                            ▼
              ┌───────────────────────────┐
              │ Enter Name, Slug, Logo    │
              └─────────────┬─────────────┘
                            │
                            ▼
              ┌────────────────────────────────────────────────────────┐
              │ 1. Insert Workspace row (task_seq = 0, status=active)  │
              │ 2. Insert WorkspaceMember (role = 'owner')             │
              │ 3. Prompt user to create first Space (Project)         │
              │ 4. Auto-create default List ("List") & statuses        │
              │ 5. Render "Getting Started" checklist                  │
              └────────────────────────────────────────────────────────┘
```

### 1.1 Step-by-Step Creation Sequence
1. **Triggering the Flow**:
   - New user signup: directed to `/onboarding`.
   - Existing user: clicks the **Workspace Switcher** in the top-left sidebar -> `+ Create Workspace`.
2. **Payload & Validation**:
   - `name`: string (1-100 chars, required).
   - `slug`: unique URL vanity alias (generated from name, alphanumeric + hyphens).
   - `logo_url` (uploaded image via file storage) or `logo_emoji` (character picker).
3. **Database Transaction**:
   - Inserts `Workspace` with `task_seq = 0`, `status = 'active'`, `created_by = session.user.id`.
   - Inserts `WorkspaceMember` record linking `workspace_id`, `user_id`, and `role = 'owner'`.
4. **Initial Space & List Bootstrapping**:
   - The onboarding flow prompts the user to name their first Space (e.g., `Engineering`).
   - On Space creation, a default `List` named `"List"` is created inside it with default statuses (`To Do`, `In Progress`, `Done`).
5. **Switching Workspaces**:
   - Accessible via the sidebar dropdown. Workspaces are fetched via `GET /api/workspaces`. Switching updates the active route to `/[workspaceId]` and updates client context without requiring full page reload.

### 1.2 Workspace Deletion Lifecycle (Asynchronous Cascade)
Deleting a workspace containing thousands of tasks, comments, and attachments can exceed serverless timeouts and cause orphaned object storage files. Kanbanica implements an **asynchronous deletion pattern**:

```
[Owner Confirms Deletion] 
       │ 
       ▼
[DELETE /api/workspaces/:id] ──► Sets status = 'deleting' in DB
                                 Enqueues 'workspace.delete' job in pg-boss
                                 Returns 202 Accepted immediately
                                 │
                                 ▼
                     [Worker Background Process]
                                 │
         ┌───────────────────────┴───────────────────────┐
         ▼                                               ▼
1. Delete Object Files (R2/S3/Local)             2. Cascade Delete DB Records
   - Attachments, avatars in batches                - Child tables (TaskAssignee, Comments, Tasks)
   - Safe idempotency: ignore 404s                  - Space, List, Sprint, Member records
                                                    - Workspace record (deleted last)
                                                         │
                                                         ▼
                                                 3. Log PlatformAuditLog
                                                 4. Send Confirmation Email to Owner
```

---

## 2. User Invitation & Magic Link Flows

Kanbanica supports two invitation mechanisms: **Direct Email Invite** and **Shareable Invite Link**, both utilizing passwordless magic links for seamless onboarding.

```
                      ┌────────────────────────────────────────┐
                      │ Owner / Admin triggers user invitation │
                      └───────────────────┬────────────────────┘
                                          │
                  ┌───────────────────────┴───────────────────────┐
                  ▼                                               ▼
         [Invite by Email]                               [Shareable Link]
         - Select Role (Admin/Member/Guest)              - Workspace Admin generates link
         - Creates `WorkspaceMember` (status='invited')  - URL: `/invite?code=TOKEN`
         - Enqueues invitation email                     - Default role: Member
                  │                                               │
                  ▼                                               ▼
    [Email Sent with Magic Token]                         [User Clicks Link]
    `/invite/:token` (valid 7 days)                               │
                  │                                               │
                  └───────────────────────┬───────────────────────┘
                                          │
                                          ▼
                         ┌─────────────────────────────────┐
                         │   Is user currently logged in?  │
                         └────────┬───────────────┬────────┘
                              Yes │               │ No
                                  │               ▼
                                  │      ┌───────────────────────────────────┐
                                  │      │ Magic Link Authentication Flow    │
                                  │      │ 1. Enter email                    │
                                  │      │ 2. Better Auth sends verify email │
                                  │      │ 3. Click link -> Session created  │
                                  │      └─────────────────┬─────────────────┘
                                  │                        │
                                  └───────────────┬────────┘
                                                  │
                                                  ▼
                                ┌───────────────────────────────────┐
                                │ Accept / Decline Banner Screen    │
                                │ "You have been invited to join    │
                                │ [Workspace Name] as [Role]"       │
                                └─────────────────┬─────────────────┘
                                                  │
                                                  ▼
                                ┌───────────────────────────────────┐
                                │ On Accept:                        │
                                │ - status = 'active'               │
                                │ - set joined_at = NOW()           │
                                │ - clear invite_token              │
                                │ - notify inviter                  │
                                │ - redirect to workspace           │
                                └───────────────────────────────────┘
```

### 2.1 Magic Link Authentication Mechanics
1. **Request**: User enters email at `/sign-in` -> `POST /api/auth/magic-link/send`.
2. **Security & Anti-Enumeration**: API always returns `"If this email is valid, a sign-in link has been sent."` regardless of whether the email is pre-registered.
3. **Token Generation**: Better Auth generates a cryptographically secure token stored in the `verification` table (TTL: 15 minutes, single-use, rate-limited to 5 requests per 15 min).
4. **Email Delivery**: Worker renders React Email template `MagicLinkEmail` and dispatches via SMTP outbox.
5. **Verification & Auto-Provisioning**:
   - Clicking link hits `/api/auth/magic-link/verify?token=xyz`.
   - If user doesn't exist, a new `User` record is created with `email_verified = true`.
   - A `Session` is generated (stored in DB, 7-day sliding expiry).

### 2.2 Pending Invite Banner for Existing Users
When an existing user signs in, the app queries `WorkspaceMember` where `email = user.email` and `status = 'invited'`. If found, a top banner alerts the user:
> *"You have a pending invite to join **Acme Corp** as **Member**. [Accept] [Decline]"*

---

## 3. Roles, Permissions & Access Control Rules

Kanbanica implements a robust **Two-Level Permission System**:
1. **Level 1: Workspace Role** (Organizational authority).
2. **Level 2: Space Permission** (Project/Space level granular capability).

```
Workspace Role (Owner | Admin | Member | Guest)
   │
   └── Space Permission (Full Access | Edit | View)
         │
         └── List (Inherits Space Permission)
               │
               └── Task & Subtask (Inherits Space Permission)
```

### 3.1 Workspace Roles Definition

| Role | Definition | Limits / Rules |
| :--- | :--- | :--- |
| **Owner** | The absolute administrative owner of the workspace. | Only **1 Owner** per workspace. Cannot be demoted or removed; must transfer ownership. Full implicit access to all spaces. |
| **Admin** | Workspace administrator. | Can manage members, invite users, create/delete spaces, edit workspace settings. Cannot delete workspace or transfer ownership. Full implicit access to all spaces. |
| **Member** | Standard organization user. | Can access public spaces and private spaces they are invited to. Cannot modify workspace settings or invite members. |
| **Guest** | External contractor, freelancer, client. | Invisible to other members. Only sees spaces explicitly invited to. **Cannot be granted Full Access on any Space (max: Edit).** |

### 3.2 Space Permissions Definition

| Permission | Capabilities |
| :--- | :--- |
| **Full Access** | Create, edit, archive, delete tasks & lists. Manage Space members and visibility. Create & close sprints. *(Blocked for Guests)* |
| **Edit** | Create and edit tasks, subtasks, checklists, attachments, comments. Move tasks. Cannot delete tasks or manage Space settings/members. |
| **View** | Read-only access to lists and tasks. Allowed to post comments, watch tasks, and receive notifications. Cannot modify task fields. |

### 3.3 Complete Capability & Permission Matrix

| Action / Capability | Owner | Admin | Member (Full) | Member (Edit) | Member (View) | Guest (Edit) | Guest (View) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Delete Workspace** |  |  |  |  |  |  |  |
| **Transfer Ownership** |  |  |  |  |  |  |  |
| **Manage Workspace Settings / Slug** |  |  |  |  |  |  |  |
| **Invite Workspace Members** |  |  |  |  |  |  |  |
| **Change User Roles (Member/Guest)** |  |  |  |  |  |  |  |
| **Create / Delete Spaces** |  |  |  |  |  |  |  |
| **View Public Spaces** |  |  |  (View) |  (View) |  (View) | *(Invited only)* | *(Invited only)* |
| **Manage Space Members** |  |  |  |  |  |  |  |
| **Create / Delete Lists & Sprints** |  |  |  |  |  |  |  |
| **Create / Edit Tasks** |  |  |  |  |  |  |  |
| **Delete Tasks** |  |  |  |  |  |  |  |
| **Assign Users & Change Due Dates** |  |  |  |  |  |  |  |
| **Add Comments & Reactions** |  |  |  |  |  |  |  |
| **View Member List of Workspace** |  |  |  |  |  |  |  |

### 3.4 Key Security & Permission Guard Rules
1. **Highest Resolution Wins**: If user is Owner or Admin, they bypass space-level checks and have implicit Full Access everywhere.
2. **Guest Escalation Prevention**: Assigning `full_access` to a `guest` returns `403 Forbidden`. Guests cannot manage members because they lack visibility of the workspace member directory.
3. **Private Space Secrecy**: Non-member users (and Guests not explicitly invited) receive `404 Not Found` rather than `403 Forbidden` to prevent revealing the existence of private spaces.
4. **Server-Side Enforcement**: UI element disabling is purely UX. Every Server Action and API Route validates via `requireSpaceMembershipAndPermission()`.

---

## 4. Notification Engine & Real-Time Delivery Workflow

The notification engine notifies users across **3 delivery channels**: In-App, Email, and Browser Desktop Push (WebPush).

```
                            [Event Triggered]
   (e.g., Task Assigned, Comment Mention, Due Date Approaching, Sprint Started)
                                   │
                                   ▼
                   ┌───────────────────────────────┐
                   │ `createNotifications()`       │
                   │ (Fire-and-Forget async IIFE)  │
                   └───────────────┬───────────────┘
                                   │
           ┌───────────────────────┼───────────────────────┐
           ▼                       ▼                       ▼
    [In-App Channel]        [Email Channel]         [Browser WebPush]
    - Check Mute Table      - Check SMTP Config     - Check VAPID Keys
    - Filter Actor self-notif- Check User Preferences- Lookup Subscription
    - Insert `Notification`   (Instant vs Digest)   - Send Push Payload
    - Push SSE Event        - Enqueue Outbox / Job  - Handle 410 Gone (cleanup)
           │                       │                       │
           ▼                       ▼                       ▼
   [Live Bell Badge]       [SMTP / Worker]         [OS Desktop Alert]
```

### 4.1 Delivery Channels Breakdown

#### 1. In-App Notifications & SSE Realtime Stream
- Client connects via `EventSource` to `GET /api/me/notifications/stream`.
- Connected controllers are stored in memory (`lib/sse-clients.ts`).
- When a notification is created, `pushToUser(userId, payload)` writes to the SSE stream.
- Client catches event, invokes SWR `mutate('/api/me/notifications')`, and updates the bell badge in real-time.
- Keepalive ping sent every 25s.

#### 2. Email Notifications (Instant & Daily Digest)
- **Capability Gated**: Automatically disabled if SMTP is unconfigured.
- **Instant Mode**: Sends email immediately via worker outbox.
- **Daily Digest Mode**: A 30-minute cron (`notification.digest-scan`) checks user preferred `digest_time` and `digest_timezone`, aggregates notifications from the last 24h, and sends a single summary email.

#### 3. Browser Push (VAPID / WebPush)
- User grants browser permission -> Subscription saved in `PushSubscription` table.
- Sent via `@web-push/web-push`. If browser returns `410 Gone` (expired endpoint), subscription is deleted automatically.

### 4.2 Deduplication, Muting & Grouping Rules
- **No Self-Notifications**: `actor_id === recipient_id` is filtered out immediately.
- **No Role Duplicates**: If a user is both an Assignee and a Watcher, they receive only 1 notification.
- **Comment Grouping**: 3+ comments on the same task within 10 minutes collapse into `"[Actor] and 2 others commented on [Task]"`.
- **Mute Suppression**: If task or space is in `MutedEntity` for the user, all notifications are suppressed.
- **90-Day Retention**: Nightly cron hard-deletes notifications where `created_at < NOW() - 90 days`.

---

## 5. End-to-End System Functionality Workflows

```
┌────────────────────────────────────────────────────────────────────────┐
│                               WORKSPACE                                │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │                     SPACE (Public / Private)                     │  │
│  │  ┌───────────────────┐  ┌─────────────────────────────────────┐  │  │
│  │  │      FOLDERS      │  │           LISTS (Pipelines)         │  │  │
│  │  │  ┌─────────────┐  │  │  ┌───────────────────────────────┐  │  │  │
│  │  │  │    Lists    │  │  │  │ Statuses: To Do | In Prog | Done│ │  │  │
│  │  │  └─────────────┘  │  │  └───────────────┬───────────────┘  │  │  │
│  │  └───────────────────┘  └──────────────────┼──────────────────┘  │  │
│  │                                            ▼                     │  │
│  │                                  ┌───────────────────┐           │  │
│  │                                  │       TASKS       │           │  │
│  │                                  │ - Subtasks        │           │  │
│  │                                  │ - Checklists      │           │  │
│  │                                  │ - Dependencies    │           │  │
│  │                                  │ - Attachments     │           │  │
│  │                                  │ - Comments        │           │  │
│  │                                  │ - Time Tracking   │           │  │
│  │                                  └───────────────────┘           │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────┐  │
│  │              SPRINTS (Backlog -> Active -> Completed)            │  │
│  └──────────────────────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────────────────────┘
```

### 5.1 Space & List Organization
- **Spaces**: Functional divisions (Engineering, Design, Marketing). Can be toggled Public or Private.
- **Folders**: Optional organizing containers grouping multiple lists.
- **Lists**: The workflow pipeline containing custom status columns (e.g., `Backlog`, `In Progress`, `Review`, `Done`). Supports List View, Kanban Board View, Calendar View, and Sprint View.

### 5.2 Task, Subtask & Dependency Workflow
- **Task Identification**: Every task gets a human-readable identifier (e.g., `#104`) generated via atomic increment of `workspace.task_seq`.
- **Subtasks**: Nested tasks inheriting parent space permissions, having independent assignees, due dates, and statuses.
- **Dependencies**: Three dependency types: `waiting_on` (blocked by), `blocking`, and `relates_to`.
- **Checklists**: Nested to-do items inside a task with draggable ordering and completion toggles.
- **Custom Fields**: Dynamic metadata attached to tasks (Dropdown, Number, Text, Date, Rating, Checkbox).

### 5.3 Agile Sprint Lifecycle
- **Planning**: Create sprint with name, goal, start date, and end date. Tasks added from backlog.
- **Active Sprint**: Only 1 sprint active at a time per list. Real-time burndown chart tracks story points vs days.
- **Auto-Close & Completion**: When sprint duration ends, worker prompts/auto-closes. Uncompleted tasks are moved to the Backlog or next Sprint.

### 5.4 Collaboration & Audit Trail
- **Rich Comments & @Mentions**: Markdown formatting, file attachments, emoji reactions, and user mentions.
- **Activity Log**: Immutable audit record written on every field modification (`status_changed`, `due_date_updated`, `assignee_added`).

### 5.5 Real-Time Synchronization Pipeline
1. Client executes a mutation via Server Action.
2. Database write completes.
3. Server calls `refreshWorkspace(workspaceId)`.
4. Connected clients receive `data_changed` event via SSE.
5. Next.js App Router revalidates path caches (`router.refresh()`).

### 5.6 Background Worker & Async Jobs
A standalone background worker process (`scripts/worker.ts`) handles asynchronous operations:
- `email.send`: Sends transactional emails via SMTP.
- `notification.digest-scan` & `notification.digest-send`: Generates daily summaries.
- `notification.due-date-reminder`: Hourly cron detecting tasks due tomorrow/today.
- `workspace.delete`: Cascade cleanup of files and records.
- `sprint.auto-close`: Nightly check for expired sprints.

---

## 6. MongoDB Architecture & Implementation Blueprint

If Kanbanica were built with **MongoDB** instead of PostgreSQL + Drizzle, the system architecture changes from relational joins and foreign key constraints to an **optimized document model** with strategic embedding, change streams, and atomic document mutations.

### 6.1 Relational vs Document Paradigm Shift

| Architectural Aspect | PostgreSQL (Current) | MongoDB (Alternative) | Design Strategy in Mongo |
| :--- | :--- | :--- | :--- |
| **Primary Keys** | UUID (`gen_random_uuid()`) | `ObjectId` (`_id`) or UUID string | Use string UUID or native `ObjectId`. |
| **Task Children (Checklists, Tags)** | Separate tables (`ChecklistItem`, `TaskTag`) | Embedded sub-document arrays | **Embed inside Task document** to eliminate joins. |
| **Task Sequences (`#123`)** | `UPDATE "Workspace" SET task_seq = task_seq + 1 RETURNING task_seq` | `findOneAndUpdate` with `$inc` | Atomic `$inc` on workspace document. |
| **Cascade Deletions** | SQL Foreign Key `ON DELETE CASCADE` | Manual application-level cascade or Pre-hook | Handled in service layer inside `ClientSession` transaction. |
| **Realtime Updates** | Custom SSE in-memory registry | **MongoDB Change Streams** + SSE / WebSockets | Native oplog tailing across multiple servers! |
| **Background Job Queue** | `pg-boss` (Postgres tables) | `Agenda` / `BullMQ` (Redis/Mongo) | Use MongoDB-native job scheduler (`agenda`). |

---

### 6.2 MongoDB Collections & Schema Design

Below is the production-ready schema design using Mongoose / MongoDB schemas:

```
┌───────────────────────────┐         ┌───────────────────────────┐
│        workspaces         │         │           users           │
│ - _id                     │         │ - _id                     │
│ - name, slug              │         │ - email, name, avatar     │
│ - task_seq (atomic inc)   │         │ - passwordHash            │
│ - members: [ {user,role} ]│         │ - sessions: [ ... ]       │
│ - inviteLinks: [ ... ]    │         └─────────────┬─────────────┘
└─────────────┬─────────────┘                       │
              │                                     │
              ▼                                     ▼
┌───────────────────────────┐         ┌───────────────────────────┐
│          spaces           │         │       notifications       │
│ - _id, workspaceId        │         │ - _id, workspaceId        │
│ - name, isPrivate         │         │ - recipientId, actorId    │
│ - members: [ {user,perm} ]│         │ - trigger, entity         │
│ - folders: [ ... ]        │         │ - read: boolean           │
│ - lists: [ ... ]          │         │ - expiresAt (TTL Index)   │
└─────────────┬─────────────┘         └───────────────────────────┘
              │
              ▼
┌─────────────────────────────────────────────────────────────────┐
│                             tasks                               │
│ - _id, workspaceId, spaceId, listId                             │
│ - seq_number: 104                                               │
│ - title, description                                            │
│ - statusId, priority, dueDate                                   │
│ - assignees: [ ObjectId(User) ]                                 │
│ - watchers: [ ObjectId(User) ]                                  │
│ - checklists: [ { title, items: [ { text, isDone } ] } ]        │
│ - customFieldValues: [ { fieldId, value } ]                     │
│ - subtasks: [ { _id, title, status, assigneeId } ]              │
│ - attachments: [ { key, filename, size, url } ]                 │
│ - dependencies: [ { targetTaskId, type } ]                      │
└─────────────────────────────────────────────────────────────────┘
```

#### 1. `workspaces` Collection
```typescript
interface IWorkspace {
  _id: string; // or ObjectId
  name: string;
  slug: string;
  logoUrl?: string;
  logoEmoji?: string;
  status: 'active' | 'deleting';
  taskSeq: number; // incremented atomically on task creation
  members: {
    userId: string;
    email?: string;
    role: 'owner' | 'admin' | 'member' | 'guest';
    status: 'active' | 'invited';
    inviteToken?: string;
    inviteExpiresAt?: Date;
    joinedAt?: Date;
  }[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}
```

#### 2. `spaces` Collection
```typescript
interface ISpace {
  _id: string;
  workspaceId: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  isPrivate: boolean;
  isArchived: boolean;
  members: {
    userId: string;
    permission: 'full_access' | 'edit' | 'view';
  }[];
  lists: {
    _id: string;
    name: string;
    folderId?: string;
    order: number;
    statuses: {
      _id: string;
      name: string;
      color: string;
      category: 'todo' | 'in_progress' | 'done' | 'cancelled';
      order: number;
    }[];
  }[];
  createdAt: Date;
  updatedAt: Date;
}
```

#### 3. `tasks` Collection (Rich Document Embedding)
```typescript
interface ITask {
  _id: string;
  workspaceId: string;
  spaceId: string;
  listId: string;
  seqNumber: number; // e.g. 104
  title: string;
  description?: string;
  statusId: string;
  priority: 'urgent' | 'high' | 'medium' | 'low' | 'none';
  storyPoints?: number;
  sprintId?: string;
  reporterId: string;
  assigneeIds: string[]; // referenced users
  watcherIds: string[];  // referenced users
  dueDateStart?: Date;
  dueDateEnd?: Date;
  
  // Embedded sub-structures for ultra-fast single-document retrieval:
  checklists: {
    _id: string;
    title: string;
    order: number;
    items: {
      _id: string;
      title: string;
      isDone: boolean;
      order: number;
    }[];
  }[];
  
  attachments: {
    _id: string;
    storageKey: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
    uploadedBy: string;
    uploadedAt: Date;
  }[];
  
  dependencies: {
    targetTaskId: string;
    type: 'blocking' | 'waiting_on' | 'relates_to';
  }[];

  customFieldValues: {
    fieldId: string;
    value: any;
  }[];

  subtasks: {
    _id: string;
    title: string;
    statusId: string;
    assigneeId?: string;
    dueDate?: Date;
    isDone: boolean;
  }[];

  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

#### 4. `notifications` Collection (with MongoDB TTL Index)
```typescript
interface INotification {
  _id: string;
  workspaceId: string;
  recipientId: string;
  actorId?: string;
  triggerType: string;
  entityType: 'task' | 'comment' | 'space' | 'workspace' | 'sprint';
  entityId: string;
  title: string;
  body?: string;
  isRead: boolean;
  readAt?: Date;
  createdAt: Date;
  expiresAt: Date; // Indexed with { expireAfterSeconds: 0 } for automatic deletion!
}
```

---

### 6.3 Handling Relational Patterns in MongoDB

#### A. Embedding vs Referencing Rules
1. **Embed when data is strictly bounded and accessed together**:
   - Checklists, checklist items, subtask summaries, and task attachments are **embedded inside the Task document**. This allows loading the entire task detail view in a **single indexed query without joins**.
   - Lists and statuses are embedded inside the `Space` document.
2. **Reference when data grows unbounded or requires global querying**:
   - `Comments`: Kept in a separate `comments` collection because a task can accumulate thousands of comments, exceeding MongoDB's 16MB document limit.
   - `ActivityLogs`: Kept in a separate `activity_logs` collection.
   - `Users`: Referenced by ID in workspace and task documents.

#### B. Permission Verification in MongoDB
To check if a user has access to a space:
```typescript
async function requireSpacePermission(userId: string, workspaceId: string, spaceId: string, requiredLevel: string) {
  // 1. Fetch workspace member role
  const workspace = await db.collection('workspaces').findOne(
    { _id: workspaceId, "members.userId": userId },
    { projection: { "members.$": 1 } }
  );
  if (!workspace || !workspace.members[0]) return false;
  
  const role = workspace.members[0].role;
  if (role === 'owner' || role === 'admin') return true; // full implicit access

  // 2. Fetch space permission
  const space = await db.collection('spaces').findOne(
    { _id: spaceId, workspaceId: workspaceId }
  );
  if (!space) return false;

  // If public and role is member -> default View
  const memberRecord = space.members.find(m => m.userId === userId);
  if (!memberRecord) {
    if (!space.isPrivate && role === 'member') {
      return requiredLevel === 'view';
    }
    return false;
  }

  return checkHierarchy(memberRecord.permission, requiredLevel);
}
```

---

### 6.4 Atomic Sequences, Concurrency & Transactions

#### Generating Unique Task Numbers (`#104`)
In PostgreSQL, this uses `RETURNING task_seq`. In MongoDB, `findOneAndUpdate` provides guaranteed atomic increments without race conditions:

```typescript
async function getNextTaskSequence(workspaceId: string): Promise<number> {
  const result = await db.collection('workspaces').findOneAndUpdate(
    { _id: workspaceId },
    { $inc: { taskSeq: 1 } },
    { returnDocument: 'after', projection: { taskSeq: 1 } }
  );
  return result.value.taskSeq;
}
```

#### Multi-Document ACID Transactions
For operations modifying multiple collections (e.g., accepting an invite or deleting a workspace):
```typescript
const session = client.startSession();
try {
  await session.withTransaction(async () => {
    // 1. Update member state
    await db.collection('workspaces').updateOne(
      { _id: workspaceId, "members.inviteToken": token },
      { 
        $set: { 
          "members.$.status": 'active',
          "members.$.userId": userId,
          "members.$.joinedAt": new Date()
        },
        $unset: { "members.$.inviteToken": "" }
      },
      { session }
    );
    // 2. Create welcome notification
    await db.collection('notifications').insertOne({
      workspaceId,
      recipientId: userId,
      title: "Welcome to the workspace!",
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 90 * 86400000)
    }, { session });
  });
} finally {
  await session.endSession();
}
```

---

### 6.5 MongoDB Change Streams for Realtime Updates

One huge advantage of MongoDB over PostgreSQL is **Native Change Streams**. Instead of maintaining single-server in-memory SSE maps, MongoDB Change Streams allow multiple application instances to listen to database mutations across a cluster:

```typescript
// Real-time worker / SSE bridge
const taskChangeStream = db.collection('tasks').watch([
  { $match: { operationType: { $in: ['insert', 'update', 'replace', 'delete'] } } }
]);

taskChangeStream.on('change', (change) => {
  const workspaceId = change.fullDocument?.workspaceId;
  if (workspaceId) {
    // Broadcast to Redis / SSE subscribers
    broadcastToWorkspace(workspaceId, {
      event: 'data_changed',
      entity: 'task',
      id: change.documentKey._id
    });
  }
});
```

---

### 6.6 Background Queue Replacement

In place of `pg-boss`, MongoDB uses **Agenda**:
```typescript
import Agenda from 'agenda';

const agenda = new Agenda({ db: { address: process.env.MONGODB_URI, collection: 'job_queue' } });

// Define Jobs
agenda.define('email.send', async (job) => {
  const { to, subject, html } = job.attrs.data;
  await sendMail({ to, subject, html });
});

agenda.define('notification.digest-scan', async () => {
  // Scan users and dispatch digests
});

// Run recurring crons
await agenda.every('30 minutes', 'notification.digest-scan');
await agenda.every('1 hour', 'notification.due-date-reminder');
await agenda.start();
```

---

### 6.7 Indexing & Query Optimization Matrix

| Collection | Compound Index Keys | Query Use Case |
| :--- | :--- | :--- |
| `workspaces` | `{ slug: 1 }` (unique) | Fast lookup by vanity slug |
| `workspaces` | `{ "members.userId": 1 }` | Find all workspaces a user belongs to |
| `workspaces` | `{ "members.inviteToken": 1 }` | Validate invitation token |
| `spaces` | `{ workspaceId: 1, isArchived: 1 }` | List active spaces in workspace |
| `tasks` | `{ workspaceId: 1, listId: 1, isArchived: 1 }` | Board & List view rendering |
| `tasks` | `{ workspaceId: 1, sprintId: 1 }` | Sprint view queries |
| `tasks` | `{ assigneeIds: 1, dueDateEnd: 1 }` | "My Tasks" and due date reminder crons |
| `tasks` | `{ title: "text", description: "text" }` | Full-text search across workspace tasks |
| `notifications`| `{ recipientId: 1, isRead: 1, createdAt: -1 }` | Bell icon unread dropdown |
| `notifications`| `{ expiresAt: 1 }` (TTL: `expireAfterSeconds: 0`) | **Automatic MongoDB deletion after 90 days** |
