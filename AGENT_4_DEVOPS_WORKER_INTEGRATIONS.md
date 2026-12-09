# Agent 4: DevOps, Background Worker & Integrations Specification & Tasks

---

## 1. Agent Scope & Mission
**Agent 4 (DevOps, Worker & Integrations)** is responsible for background job queue orchestration (`pg-boss` / `agenda`), transactional email dispatch (SMTP / Nodemailer), WebPush VAPID push notifications, scheduled cron jobs, Docker containerization, CI/CD pipelines, and health monitoring.

**Core Tech Stack:** `pg-boss` / `agenda`, Nodemailer, `@web-push/web-push`, React Email, Docker & Docker Compose, GitHub Actions, Vitest / Playwright.

---

## 2. Background Worker Architecture

```
                  ┌────────────────────────────────────────┐
                  │          Next.js Web Process           │
                  │ (API Routes & Server Actions Enqueue)  │
                  └───────────────────┬────────────────────┘
                                      │ Enqueue Job Payload
                                      ▼
                        ┌───────────────────────────┐
                        │ Persistent DB Queue Table │
                        │  (pg-boss / Mongo Agenda) │
                        └─────────────┬─────────────┘
                                      │ Polls / Triggers
                                      ▼
                  ┌────────────────────────────────────────┐
                  │    Standalone Worker (worker.ts)       │
                  └───────────────────┬────────────────────┘
                                      │
         ┌────────────────────────────┼────────────────────────────┐
         ▼                            ▼                            ▼
[Transactional Email]       [Scheduled Cron Jobs]        [Asynchronous Cleanup]
- Magic link invite email   - 30m digest scan            - Workspace cascade deletion
- Task assignment email     - 1h due-date reminder       - 90-day notification pruning
- Comment mention email     - Nightly sprint auto-close  - Orphaned storage deletion
```

---

## 3. Detailed Task Breakdown for Agent 4

### Module 1: Background Worker & Job Queue Engine
- [ ] **Task 1.1: Background Worker Process Setup (`scripts/worker.ts`)**
  - Implement standalone worker lifecycle with graceful shutdown (`SIGINT`, `SIGTERM`).
  - Configure `pg-boss` connection pooling, retry limits, exponential backoff, and dead-letter queues.
  - Register job handlers in `lib/worker/boss.ts`.
- [ ] **Task 1.2: Job Definitions & Handlers (`lib/worker/handlers/`)**
  - `email.send`: Reads payload, renders React Email template, sends via SMTP transport.
  - `workspace.delete`: Executes multi-stage cascade deletion of files and database entities.
  - `notification.digest-scan`: Identifies users whose local timezone matches digest window.
  - `notification.digest-send`: Collects 24h notification summaries and dispatches email.
  - `notification.due-date-reminder`: Scans for tasks due tomorrow or overdue and emits alerts.
  - `sprint.auto-close`: Automatically marks expired sprints as completed and shifts tasks.

---

### Module 2: Transactional Email & Outbox Engine
- [ ] **Task 2.1: SMTP Transport & Resilient Outbox (`lib/smtp/` & `lib/email/`)**
  - Implement Nodemailer transport with TLS support and fallback logger for local development.
  - Implement `EmailOutbox` durable table: Writes outbound emails to DB first, worker dequeues and dispatches (ensures zero lost emails during SMTP outages).
- [ ] **Task 2.2: React Email Templates**
  - `MagicLinkEmail.tsx`: Sign-in / invitation email with secure token link and expiry details.
  - `WorkspaceInviteEmail.tsx`: Workspace invitation with sender name and role badge.
  - `NotificationDigestEmail.tsx`: 24-hour activity summary table with direct links to tasks.
  - `TaskAssignedEmail.tsx`: Immediate assignment alert with task title and description preview.

---

### Module 3: WebPush (VAPID) Desktop Notifications
- [ ] **Task 3.1: VAPID Key Generation & Push Dispatcher (`lib/notifications/push.ts`)**
  - Configure `@web-push/web-push` with `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`.
  - Implement `sendPushNotification(subscription, payload)` handling OS desktop alerts.
  - Implement `410 Gone` error handler: Automatically deletes stale/expired device subscriptions from the database.

---

### Module 4: Docker Containerization & Deployment
- [ ] **Task 4.1: Production Multi-Stage Dockerfile**
  - Implement lightweight standalone Next.js image (`output: 'standalone'`).
  - Bundle `sharp` and native dependencies properly without bloat.
  - Expose non-root user for container security.
- [ ] **Task 4.2: Standalone Worker Dockerfile (`Dockerfile.worker`)**
  - Dedicated lightweight image running `scripts/worker.ts` with tsx/node runtime.
- [ ] **Task 4.3: Docker Compose Configurations**
  - `docker-compose.yml`: Multi-container stack (Postgres + Next.js Web App + Worker + Local Storage Volume).
  - `docker-compose.external-db.yml`: Production configuration targeting managed Postgres / Supabase / Neon or MongoDB Atlas.

---

### Module 5: Testing, CI/CD & Health Monitoring
- [ ] **Task 5.1: Automated Test Suites (Vitest & Playwright)**
  - Unit tests for permission validation matrix (`lib/permissions.test.ts`).
  - Integration tests for invitation flows, magic link auth, and task CRUD mutations.
  - End-to-end tests for workspace onboarding and invite acceptance.
- [ ] **Task 5.2: CI/CD Pipeline (GitHub Actions)**
  - Automated linting (`biome check`), TypeScript compilation (`tsc --noEmit`), and Vitest runner on PRs.
  - Automated Docker container image build and publishing.
- [ ] **Task 5.3: System Healthcheck Endpoint (`/api/health`)**
  - Implement `/api/health` checking Database connectivity, Storage driver access, and Worker heartbeat.
