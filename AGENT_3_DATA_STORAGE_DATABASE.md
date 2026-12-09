# Agent 3: Database & Data Storage Engineering Specification & Tasks

---

## 1. Agent Scope & Mission
**Agent 3 (Database & Data Storage)** is responsible for the persistence tier, data modeling (PostgreSQL + Drizzle ORM and MongoDB schemas), ACID transactions, migration pipelines, indexing strategies, sequence generation, file storage drivers (Local / Cloudflare R2 / AWS S3), and data lifecycle/cascade deletion routines.

**Core Tech Stack:** PostgreSQL 16+ / MongoDB 6+, Drizzle ORM / Mongoose, AWS S3 SDK (`@aws-sdk/client-s3`), Zod database models, Full-Text Search indexing.

---

## 2. Database Schema Architecture

### Dual Implementation Strategy: Relational (PostgreSQL) vs Document (MongoDB)

```
                       RELATIONAL SCHEMA (PostgreSQL / Drizzle)
                       
   ┌──────────────┐ 1      * ┌─────────────────┐ 1      * ┌──────────────┐
   │  Workspace   ├─────────┤ WorkspaceMember ├─────────┤     User     │
   └──────┬───────┘          └─────────────────┘          └──────┬───────┘
          │ 1                                                    │ 1
          │ *                                                    │ *
   ┌──────▼───────┐ 1      * ┌─────────────────┐          ┌──────▼───────┐
   │    Space     ├─────────┤   SpaceMember   │          │ Notification │
   └──────┬───────┘          └─────────────────┘          └──────────────┘
          │ 1
          │ *
   ┌──────▼───────┐ 1      * ┌─────────────────┐ 1      * ┌──────────────┐
   │     List     ├─────────┤      Task       ├─────────┤   Comment    │
   └──────────────┘          └────────┬────────┘          └──────────────┘
                                      │ 1
                                      │ *
                             ┌────────▼────────┐
                             │ Checklist / Tag │
                             └─────────────────┘

─────────────────────────────────────────────────────────────────────────────

                       DOCUMENT SCHEMA (MongoDB Collections)
                       
   ┌────────────────────────────────┐         ┌─────────────────────────────┐
   │           workspaces           │         │            users            │
   │  _id, name, slug, task_seq     │         │  _id, email, name, avatar   │
   │  members: [ { userId, role } ] │         │  sessions: [ { token } ]    │
   └───────────────┬────────────────┘         └──────────────┬──────────────┘
                   │                                         │
                   ▼                                         ▼
   ┌────────────────────────────────┐         ┌─────────────────────────────┐
   │             spaces             │         │        notifications        │
   │  _id, workspaceId, name        │         │  _id, recipientId, actorId  │
   │  members: [ { userId, perm } ] │         │  trigger, entity, isRead    │
   │  lists: [ { name, statuses } ] │         │  expiresAt (TTL Index)      │
   └───────────────┬────────────────┘         └─────────────────────────────┘
                   │
                   ▼
   ┌────────────────────────────────────────────────────────────────────────┐
   │                                 tasks                                  │
   │  _id, workspaceId, spaceId, listId, seq_number (#104), title, status   │
   │  assigneeIds: [ ObjectId ], watcherIds: [ ObjectId ]                   │
   │  checklists: [ { title, items: [ { text, isDone } ] } ]                │
   │  attachments: [ { storageKey, fileName, fileSize, mimeType } ]         │
   │  dependencies: [ { targetTaskId, type } ]                              │
   │  customFields: [ { fieldId, value } ]                                  │
   │  subtasks: [ { title, isDone, assigneeId } ]                           │
   └────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Detailed Task Breakdown for Agent 3

### Module 1: Relational Schema & Drizzle ORM Management (PostgreSQL)
- [ ] **Task 1.1: Core Drizzle Tables Definition (`db/schema/`)**
  - Implement `workspaces`, `workspace_members`, `spaces`, `space_members`, `lists`, `list_statuses`.
  - Implement `tasks`, `task_assignees`, `task_watchers`, `task_tags`, `task_dependencies`.
  - Implement `checklists`, `checklist_items`, `comments`, `comment_reactions`, `activity_logs`.
  - Implement `notifications`, `user_notification_preferences`, `user_email_preferences`, `muted_entities`, `push_subscriptions`.
- [ ] **Task 1.2: Atomic Counter & Sequence Generator**
  - Implement atomic sequence increment SQL query:
    ```sql
    UPDATE "workspaces" SET task_seq = task_seq + 1 WHERE id = $1 RETURNING task_seq;
    ```
  - Guard against concurrency race conditions during bulk task creation.
- [ ] **Task 1.3: Migration Engine & Seed Scripts**
  - Configure `drizzle-kit` migration scripts with automated schema diffing.
  - Create database seed script (`scripts/seed.ts`) generating sample workspaces, spaces, lists, tasks, and members for development.

---

### Module 2: MongoDB Document Architecture & Mongoose Models
- [ ] **Task 2.1: MongoDB Schema & Collection Setup**
  - Design and define Mongoose schemas for `workspaces`, `users`, `spaces`, `tasks`, `comments`, `notifications`, and `activity_logs`.
  - Implement sub-document embedding for task checklists, attachments, custom field values, and subtasks to ensure single-document retrieval speeds.
- [ ] **Task 2.2: Atomic Sequences in MongoDB (`$inc`)**
  - Implement atomic task sequence generation:
    ```typescript
    const ws = await db.collection('workspaces').findOneAndUpdate(
      { _id: workspaceId },
      { $inc: { taskSeq: 1 } },
      { returnDocument: 'after' }
    );
    ```
- [ ] **Task 2.3: MongoDB TTL Indexes for Automatic Expiration**
  - Configure automatic 90-day notification expiration index:
    ```typescript
    notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
    ```
  - Configure verification token expiration index (15-minute TTL).
- [ ] **Task 2.4: MongoDB Change Streams Bridge**
  - Implement MongoDB oplog change stream watcher on the `tasks` and `notifications` collections for distributed multi-instance real-time fan-out.

---

### Module 3: File Storage Driver & Asset Management
- [ ] **Task 3.1: Multi-Driver Storage Abstraction (`lib/storage.ts`)**
  - Implement unified file storage interface:
    - `uploadFile(fileStream, key, mimeType)`
    - `deleteFile(key)`
    - `deleteFilesBatch(keys[])`
    - `getDownloadUrl(key)`
  - Support `STORAGE_DRIVER = 'local'` (saved to `./uploads/` directory).
  - Support `STORAGE_DRIVER = 's3'` / `'r2'` (Cloudflare R2 / AWS S3 using `@aws-sdk/client-s3`).
- [ ] **Task 3.2: Avatar & Attachment Storage Rules**
  - Enforce file validation: Max 10MB per task attachment, max 2MB per user/workspace avatar.
  - Store relative storage keys (`workspaces/{id}/attachments/{uuid}.png`) in database — never store absolute URLs.

---

### Module 4: Data Lifecycle, Cascade Cleanup & Retention
- [ ] **Task 4.1: Asynchronous Workspace Cascade Deletion Engine**
  - Implement deletion worker handler:
    1. Query all files associated with workspace (attachments, avatars) and delete from S3/R2 in chunks of 50.
    2. Cascade delete database entities in dependency order within a transaction.
    3. Delete workspace record last.
    4. Write platform audit log entry.
- [ ] **Task 4.2: Data Retention & Pruning Crons**
  - Daily cron hard-deleting notifications older than 90 days (`created_at < NOW() - 90 days`).
  - Prune expired session records and orphan verification tokens.
