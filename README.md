# TeamOrbit

A full-stack starting point for a collaborative project and task management app:

- React, TypeScript, Vite, Tailwind CSS, and DaisyUI client
- Express API with MongoDB/Mongoose
- Google OAuth and email/password authentication
- MongoDB-backed sessions, workspaces, projects, tasks, comments, and subtasks

## Requirements

- Node.js 20+
- MongoDB installed and running locally
- Google OAuth web application credentials (optional until you enable Google sign-in)

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `SESSION_SECRET` to a random value of at least 32 characters.
3. Install `mkcert` and the browser certificate utilities for your operating system (on Ubuntu, run `sudo apt install mkcert libnss3-tools`), then create a trusted local certificate:

   ```sh
   mkcert -install
   mkdir -p .certs
   mkcert -cert-file .certs/localhost.pem -key-file .certs/localhost-key.pem localhost 127.0.0.1 ::1
   ```

4. Add your Google client ID and secret to `.env`. In Google Cloud Console, add the exact callback URI configured by `GOOGLE_CALLBACK_URL`. Locally, the default is `https://localhost:5173/auth/google/callback`; in production it defaults to `FRONTEND_URL` plus `/auth/google/callback`.
5. Install dependencies and start the API and client:

   ```sh
   npm install
   npm run dev
   ```

6. Open <https://localhost:5173>, create an account, and follow the workspace/project setup.

The Vite development server provides HTTPS on port 5173 using the locally trusted certificate in `.certs/`; these generated certificate files are ignored by Git. It proxies API and authentication requests to the Express server on local-only port 3001. The API connects to `mongodb://127.0.0.1:27017/teamorbit` by default. MongoDB creates the database and collections when the first account or workspace is saved. Check `https://localhost:5173/api/health` for API/database status.

Password reset email is optional. To enable it, fill in `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, and `SMTP_PASSWORD` in `.env`.
For production, set `FRONTEND_URL` to the public HTTPS address of the deployed client and register its `/auth/google/callback` URI in Google Cloud Console. An explicit `GOOGLE_CALLBACK_URL` overrides that default. Workspace invite links use `FRONTEND_URL` and expire after seven days.

Run `npm test` to exercise invitation, shared-workspace access, RBAC, member requests, notifications, and recurring-task flows. The test requires a reachable MongoDB instance, uses a uniquely named `teamorbit_test_*` database, and removes that database when it finishes. Set `MONGODB_TEST_URI` to a non-production MongoDB connection string when testing against a different local test server.

Never commit `.env` or share OAuth/SMTP secrets. If a client secret has been exposed, rotate it in its provider console before using it.

## Deploy to Vercel

Create the Vercel project from the repository root. [`vercel.json`](./vercel.json) builds the Vite client, publishes `apps/client/dist`, routes `/api/*` and `/auth/*` to the Express function, and sends other paths to the SPA entry point. Local HTTPS certificates are optional for the production build.

Set these variables in Vercel **Project Settings → Environment Variables**; do not copy local development values blindly:

- `MONGODB_URI`: a reachable hosted MongoDB URI, such as a MongoDB Atlas connection string. The local `127.0.0.1` URI only works on the development machine and cannot be reached by Vercel.
- `SESSION_SECRET`: a random secret of at least 32 characters.
- `FRONTEND_URL`: the deployed HTTPS origin, for example `https://your-project.vercel.app`.
- `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`: the OAuth credentials. Set `GOOGLE_CALLBACK_URL` to `https://your-project.vercel.app/auth/google/callback` and register that exact URI in Google Cloud Console. If omitted, the callback is derived from `FRONTEND_URL`.
- SMTP variables are optional; password-reset email remains unavailable until they are configured.

The API connects to MongoDB on each serverless cold start and reuses the connection while the function instance stays warm. Check the deployed `/api/health` route after setting the production variables.

Task images are sent as JSON/base64 and can exceed Vercel's standard request-body limit. For the configured 6 MB image total, enable Vercel's 20 MiB request-body beta or move uploads to object storage; otherwise large task submissions can receive HTTP 413.

## MongoDB data model

MongoDB stores documents in collections rather than rows in SQL tables. The API uses the following collections in the `teamorbit` database; references between records use MongoDB `_id` values.

| Collection | Functionality | Main data and relationships |
| --- | --- | --- |
| `users` | Email/password and Google sign-in | Email, password hash, Google ID, profile fields, and password-reset metadata. |
| `workspaces` | Workspace ownership and membership lookup | Name, logo, owner user ID, and member user IDs. Per-member roles are stored in `workspacemembers`. |
| `workspacemembers` | Workspace RBAC | One record per workspace/user pair with `admin`, `member`, or `viewer` role. |
| `projects` | Projects, lists, and sprints | Workspace and owner user IDs, color, plus embedded list and sprint names. |
| `tasks` | Tasks and task collaboration | Workspace, project, owner, and assignee IDs; status, priority, dates, tags, description, list, sprint, and archive state. Comments and image attachments are embedded; subtasks and dependencies reference other task IDs. |
| `invitations` | Workspace invite links | Workspace and creator IDs, hashed invite token, optional email, role, expiration, and acceptance details. Raw invite tokens are not stored. |
| `memberrequests` | Admin approval workflow | Workspace and requester IDs, requested email/role, status, reviewer, and resulting member/invitation references. |
| `notifications` | In-app notifications | Recipient and workspace IDs, optional actor/task/project/request references, type, message, and read timestamp. |
| `sessions` | Persistent sign-in sessions | Session data and expiry, managed by `connect-mongo`. |

Important indexes enforce or speed up common lookups: unique user email; sparse unique Google ID; unique `(workspace, user)` membership; workspace/project/task reference indexes; unique hashed invitation tokens and automatic expiry; a sparse unique recurring-task source; and notification recipient/date indexes. MongoDB’s `_id` index is present on every collection. Theme and notification display preferences are stored in the browser, not MongoDB.

In MongoDB Compass, connect using the `MONGODB_URI` from `.env`, open `teamorbit`, then open `tasks` and its **Documents** tab to see saved tasks. Select the collection’s **Indexes** tab to inspect its indexes.

## Current app functionality

- Email signup/sign-in, Google sign-in, logout, and SMTP-based password reset
- Workspace creation with a selectable emoji logo, member/role management, and Admin-generated single-use invite links
- Shared workspace access for invited members, with project and task collaboration
- Workspace-wide roles apply across all projects: Viewers are read-only; Members can create/delete tasks, move them between statuses/lists/sprints, and assign roles to other users but cannot edit task details; Admins have full access and are the only role that can add/remove members
- Member/Viewer addition requests with Admin notifications, approval/rejection, and email-bound invite links for people without an account
- Project creation with a color
- Board, list, and calendar views
- List view with status groups, closed tasks, subtasks, configurable columns, and a full task-creation dialog
- Task search, status/priority/assignee filters, sorting, and archive view
- Task status, priority, member assignment/handover, dates, tags, description, image attachments (including clipboard paste), comments, subtasks, and dependencies
- In-app notifications for task creation, assignment, comments, workspace joins, role changes, and member requests; notifications refresh every 30 seconds while the app is open
- Profile settings for workspace members, system/light/dark appearance, and in-app notification categories; these preferences are stored in the current browser
- Daily, weekly, and monthly recurring tasks that create the next occurrence when completed
- Project lists and sprints

The first project starts with a small editable sample task to demonstrate the task details view. Invitees sign in or create an account before accepting a link. Email delivery of invites is not required; Admins can copy and share links directly. Enterprise SSO and real-time push delivery need additional provider and infrastructure setup.
Task creation accepts up to five PNG, JPEG, WebP, or GIF images (3 MB each, 6 MB total).

## Structure

- `apps/client` — responsive sign-in, onboarding, and workspace UI
- `apps/server` — Express API, authentication, sessions, Mongoose models, and task routes

## Next.js implementation

The repository also includes the Next.js implementation under `app/`, `actions/`, `components/`, and `lib/`. It shares the root dependencies and can be run separately from the Vite app:

```sh
npm run dev:next
npm run build:next
npm run start:next
```

The default `dev`, `build`, and `start` scripts continue to run the Vite client and Express API used by the deployment branch.
