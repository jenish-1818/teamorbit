# Agent 1: UI / UX & Frontend Engineering Specification & Tasks

---

## 1. Agent Scope & Mission
**Agent 1 (UI/UX Frontend)** is responsible for the user interface, component architecture, client state management, interactive views (Board, List, Calendar, Sprints), responsive design, animations, drag-and-drop interactions, and accessibility across all routes.

**Core Tech Stack:** Next.js App Router (React 19 / Server & Client Components), Vanilla CSS / Tailwind / DaisyUI tokens, Lucide Icons, SWR / React Query, `@dnd-kit` (Drag & Drop), `@emoji-mart/react`.

---

## 2. Component Hierarchy & Layout Tree

```
app/
├── (auth)/
│   ├── sign-in/page.tsx               <-- Magic Link request & status cards
│   ├── invite/[token]/page.tsx        <-- Accept / Decline invite screen
│   └── onboarding/page.tsx            <-- Multi-step workspace & space wizard
└── (app)/
    └── [workspaceId]/
        ├── layout.tsx                 <-- Topbar, Sidebar, Workspace Switcher, SSE Listener
        ├── page.tsx                   <-- Workspace overview / dashboard
        ├── notifications/page.tsx     <-- Full-screen notification inbox
        ├── settings/                  <-- General, Members, Security, Notification Prefs
        └── [spaceId]/
            ├── layout.tsx             <-- Space Header, View Mode Switcher
            ├── board/page.tsx         <-- Kanban Board (columns by status, @dnd-kit)
            ├── list/page.tsx          <-- Hierarchical List View (grouped by status/priority)
            ├── calendar/page.tsx      <-- Month/Week/Day Calendar View
            ├── sprint/page.tsx        <-- Sprint Backlog & Active Sprint Board
            └── task/[taskId]/page.tsx <-- Task Detail Slideout / Modal (rich editor, comments)
```

---

## 3. Detailed Task Breakdown for Agent 1

### Module 1: Authentication & Onboarding UI
- [ ] **Task 1.1: Sign-In & Magic Link Request Screen**
  - Implement `/sign-in` responsive card with email input and "Send Sign-In Link" button.
  - Create interactive "Check your email" status screen with animated pulsing indicator, countdown timer for resending (60s), and "Wrong email? Go back" action.
- [ ] **Task 1.2: Invite Acceptance Landing Screen**
  - Implement `/invite/[token]` page displaying workspace logo, inviting user avatar, role offered, and "Accept Invitation" / "Decline" buttons.
  - Render persistent "Pending Invitation" top banner on authenticated layouts when pending invites exist.
- [ ] **Task 1.3: Onboarding Multi-Step Wizard**
  - Step 1: Workspace Name, URL slug preview, Logo upload & Emoji picker.
  - Step 2: First Space creation (Name, Color picker, Public/Private toggle).
  - Step 3: Getting Started Interactive Checklist on initial empty list view.

---

### Module 2: Workspace Navigation & Shell Architecture
- [ ] **Task 2.1: Global Sidebar & Workspace Switcher**
  - Implement workspace switcher dropdown showing current workspace avatar, list of user workspaces, and "+ Create Workspace" trigger.
  - Render collapsible tree: Spaces -> Folders -> Lists -> Pinned Views.
  - Handle active route indicators, badge counters, and keyboard shortcuts (`Cmd+K`, `Cmd+B`).
- [ ] **Task 2.2: Global Navigation Header & Search Trigger**
  - Implement top breadcrumb navigation (Workspace > Space > List > Task).
  - Search trigger opening global spotlight modal with filter chips (assignee, status, date).
  - Profile avatar dropdown with theme switcher, Settings, and Sign Out.
- [ ] **Task 2.3: Real-Time Notification Bell & Slideout Drawer**
  - Bell icon with animated unread badge counter (`9+`).
  - Slideout drawer with tabbed filters (`All`, `Unread`, `Mentions`).
  - Notification items with relative timestamps, actor avatars, "Mark Read" on click, "Dismiss" (X), "Mark all as read", and "Clear all" buttons.

---

### Module 3: Task Views & Drag-and-Drop Engines
- [ ] **Task 3.1: Kanban Board View (`@dnd-kit`)**
  - Render swimlanes/columns mapped to List Statuses (`To Do`, `In Progress`, `Review`, `Done`).
  - Implement smooth drag-and-drop card reordering and cross-column status transitions with optimistic UI updates.
  - Card preview displaying priority badges, tag pills, assignee avatars, subtask progress bar, and attachment counters.
  - Inline quick-add task card at the bottom of each column.
- [ ] **Task 3.2: Hierarchical List View**
  - Render collapsible status groups with task counts and story point summaries.
  - Multi-column grid: Checkbox, Title, Assignee, Status, Priority, Due Date, Tags, Custom Fields.
  - Keyboard navigation (Arrow keys up/down, Enter to open, Space to complete).
  - Bulk selection action bar (Delete, Move, Change Status, Assign).
- [ ] **Task 3.3: Calendar & Timeline View**
  - Month, Week, and Day grid layouts with task date ranges.
  - Drag-and-drop task rescheduling.
- [ ] **Task 3.4: Sprint Planning & Burndown UI**
  - Active sprint board with sprint goal banner, countdown timer, and story point tally.
  - Backlog view with drag-and-drop ordering between Backlog and Sprint containers.
  - Story point burndown chart visualization.

---

### Module 4: Task Detail Modal & Collaboration UI
- [ ] **Task 4.1: Task Detail Panel / Slideout**
  - Task header: Human-readable ID (`#104`), title auto-save input, status dropdown, priority selector.
  - Markdown task description editor with preview, syntax highlighting, and `@mention` autocomplete.
  - Subtasks checklist with completion progress bar and nested drag reordering.
  - Dependency manager showing `Blocking`, `Waiting On`, and `Relates To` chips.
  - Attachment gallery with drag-and-drop file upload zone, image preview lightbox, and download links.
- [ ] **Task 4.2: Activity Log & Comment Thread Stream**
  - Real-time comment stream with rich text, reply threads, and emoji reactions picker (`@emoji-mart/react`).
  - Immutable activity timeline displaying system audits (e.g., *"Jane changed status to Done 2h ago"*).

---

### Module 5: Settings & Administration UI
- [ ] **Task 5.1: Workspace Settings (General & Security)**
  - Name, slug, logo editor, Danger Zone (Delete Workspace with confirmation modal).
  - Shareable invite link toggle, copy to clipboard, and "Regenerate Link" button.
- [ ] **Task 5.2: Member Management Table**
  - Searchable list of members with avatar, role dropdown (Owner/Admin/Member/Guest), and "Remove" action.
  - "Pending Invites" tab with resend and revoke buttons.
  - `<InviteMemberModal>` reusable dialog.
- [ ] **Task 5.3: User Notification & Email Preferences UI**
  - Delivery mode selection (`Instant`, `Daily Digest`, `Off`).
  - Matrix table with toggles for In-App, Email, and Push notifications per event type.
  - Muted spaces and tasks manager with 1-click unmute.
