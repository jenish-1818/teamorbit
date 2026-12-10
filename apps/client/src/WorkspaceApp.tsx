import { useCallback, useEffect, useMemo, useState, type ClipboardEvent, type DragEvent, type FormEvent } from "react";
import {
  Activity,
  Archive,
  ArrowDownWideNarrow,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CircleUserRound,
  Command,
  Ellipsis,
  Flag,
  Inbox,
  ImagePlus,
  Layers3,
  LayoutDashboard,
  List,
  LogOut,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { api } from "./api";
import Dropdown from "./Dropdown";
import NotificationCenter from "./NotificationCenter";
import MemberRequestDialog from "./MemberRequestDialog";
import SettingsDialog, { type NotificationPreferences, type ThemePreference } from "./SettingsDialog";
import TaskDetail from "./TaskDetail";
import WorkspacePeopleDialog from "./WorkspacePeopleDialog";
import type { NewTaskAttachment, NewTaskDetails, Project, Task, User, Workspace, WorkspaceMember } from "./types";

type Props = {
  user: User;
  workspace: Workspace;
  workspaces: Workspace[];
  project: Project;
  tasks: Task[];
  onTasksChange: (tasks: Task[] | ((previous: Task[]) => Task[])) => void;
  onProjectChange: (project: Project) => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onOpenNotification: (workspaceId: string, projectId: string, taskId: string) => Promise<void>;
  onNewProject: () => void;
  onSignOut: () => Promise<void>;
  onError: (message: string) => void;
};

type ViewMode = "Board" | "List" | "Calendar";
type Navigation = "Overview" | "Inbox" | "My Tasks" | "Project";
type Modal = "task" | "list" | "sprint" | null;
type Status = Task["status"];
type ListColumn = "Assignee" | "Start date" | "Due date" | "Priority" | "Tags";

const statuses: Status[] = ["todo", "in_progress", "review", "done"];
const allowedTaskImageTypes = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const maxTaskImageBytes = 3 * 1024 * 1024;
const maxTaskImageTotalBytes = 6 * 1024 * 1024;
const maxTaskImages = 5;
const statusNames: Record<Status, string> = {
  todo: "To do",
  in_progress: "In progress",
  review: "Review",
  done: "Done",
};
const priorities: Task["priority"][] = ["urgent", "high", "normal", "low", "none"];
const themePreferenceKey = "teamorbit.theme";
const notificationPreferencesKey = "teamorbit.notificationPreferences";
const defaultNotificationPreferences: NotificationPreferences = {
  taskAssignments: true,
  taskActivity: true,
  workspaceActivity: true,
};
const priorityNames: Record<Task["priority"], string> = {
  none: "No priority",
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

function loadThemePreference(): ThemePreference {
  const saved = window.localStorage.getItem(themePreferenceKey);
  return saved === "light" || saved === "dark" || saved === "system" ? saved : "dark";
}

function loadNotificationPreferences(): NotificationPreferences {
  const saved = window.localStorage.getItem(notificationPreferencesKey);
  if (!saved) return defaultNotificationPreferences;
  try {
    const parsed: unknown = JSON.parse(saved);
    if (parsed && typeof parsed === "object") {
      const values = parsed as Record<string, unknown>;
      return {
        taskAssignments: typeof values.taskAssignments === "boolean" ? values.taskAssignments : true,
        taskActivity: typeof values.taskActivity === "boolean" ? values.taskActivity : true,
        workspaceActivity: typeof values.workspaceActivity === "boolean" ? values.workspaceActivity : true,
      };
    }
  } catch {
    return defaultNotificationPreferences;
  }
  return defaultNotificationPreferences;
}

function readTaskImage(file: File): Promise<NewTaskAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name || "the pasted image"}.`));
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error(`Could not read ${file.name || "the pasted image"}.`));
        return;
      }
      resolve({ name: file.name || "pasted-image", size: file.size, dataUrl: reader.result });
    };
    reader.readAsDataURL(file);
  });
}

export default function WorkspaceApp({
  user,
  workspace,
  workspaces,
  project,
  tasks,
  onTasksChange,
  onProjectChange,
  onSelectWorkspace,
  onOpenNotification,
  onNewProject,
  onSignOut,
  onError,
}: Props) {
  const [view, setView] = useState<ViewMode>("Board");
  const [navigation, setNavigation] = useState<Navigation>("Project");
  const [activeList, setActiveList] = useState(project.lists[0] || "List");
  const [activeSprint, setActiveSprint] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("none");
  const [groupBy, setGroupBy] = useState("status");
  const [showArchived, setShowArchived] = useState(false);
  const [showClosed, setShowClosed] = useState(true);
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [listColumns, setListColumns] = useState<ListColumn[]>(["Assignee", "Due date", "Priority"]);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [modalValue, setModalValue] = useState("");
  const [newTaskStatus, setNewTaskStatus] = useState<Status>("todo");
  const [newTaskAssignee, setNewTaskAssignee] = useState("");
  const [newTaskStartDate, setNewTaskStartDate] = useState("");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState<Task["priority"]>("none");
  const [newTaskTags, setNewTaskTags] = useState("");
  const [newTaskDescription, setNewTaskDescription] = useState("");
  const [newTaskImages, setNewTaskImages] = useState<NewTaskAttachment[]>([]);
  const [imageProcessing, setImageProcessing] = useState(false);
  const [profileMenuAnchor, setProfileMenuAnchor] = useState<"sidebar" | "topbar" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [themePreference, setThemePreference] = useState<ThemePreference>(loadThemePreference);
  const [systemPrefersDark, setSystemPrefersDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(loadNotificationPreferences);
  const [workspaceMenuOpen, setWorkspaceMenuOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteUrl, setInviteUrl] = useState("");
  const [inviteExpiresAt, setInviteExpiresAt] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceMember["role"]>("member");
  const [inviteEmail, setInviteEmail] = useState("");
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [membersWorkspaceId, setMembersWorkspaceId] = useState("");
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [memberRequestOpen, setMemberRequestOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActiveList(project.lists[0] || "List");
    setActiveSprint("");
    setNavigation("Project");
  }, [project._id, project.lists]);

  useEffect(() => {
    let active = true;
    setMembers([]);
    setMembersWorkspaceId("");
    api.workspaceMembers(workspace._id)
      .then((result) => { if (active) { setMembers(result); setMembersWorkspaceId(workspace._id); } })
      .catch((reason) => { if (active) onError(reason instanceof Error ? reason.message : "Could not load workspace members."); });
    return () => { active = false; };
  }, [workspace._id, onError]);

  const currentRole: WorkspaceMember["role"] = workspace.owner === user.id
    ? "admin"
    : membersWorkspaceId === workspace._id
      ? members.find((member) => member.id === user.id)?.role || "viewer"
      : "viewer";
  const canCreateTasks = currentRole === "admin" || currentRole === "member";
  const canMoveTasks = canCreateTasks;
  const isAdmin = currentRole === "admin";
  const resolvedTheme = themePreference === "system" ? systemPrefersDark ? "dark" : "light" : themePreference;

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystemTheme = (event: MediaQueryListEvent) => setSystemPrefersDark(event.matches);
    setSystemPrefersDark(media.matches);
    media.addEventListener("change", updateSystemTheme);
    return () => media.removeEventListener("change", updateSystemTheme);
  }, []);

  function changeThemePreference(theme: ThemePreference) {
    setThemePreference(theme);
    try {
      window.localStorage.setItem(themePreferenceKey, theme);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not save the theme setting in this browser.");
    }
  }

  function changeNotificationPreferences(preferences: NotificationPreferences) {
    setNotificationPreferences(preferences);
    try {
      window.localStorage.setItem(notificationPreferencesKey, JSON.stringify(preferences));
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not save notification settings in this browser.");
    }
  }

  async function signOutFromProfile() {
    setProfileMenuAnchor(null);
    try {
      await onSignOut();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not sign out.");
    }
  }

  const refreshMembers = useCallback(async () => {
    const updated = await api.workspaceMembers(workspace._id);
    setMembers(updated);
    setMembersWorkspaceId(workspace._id);
  }, [workspace._id]);

  const visibleTasks = useMemo(() => {
    let result = tasks.filter((task) => {
      if (task.parentTask && !(navigation === "Project" && view === "List" && showSubtasks)) return false;
      if (task.archived !== showArchived) return false;
      if (view === "List" && !showClosed && task.status === "done") return false;
      if (navigation === "Project" && task.listName !== activeList) return false;
      if (navigation === "My Tasks" && task.assignee !== user.id) return false;
      if (navigation === "Inbox" && !task.comments.length) return false;
      if (activeSprint && task.sprint !== activeSprint) return false;
      if (statusFilter !== "all" && task.status !== statusFilter) return false;
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      if (assigneeFilter === "me" && task.assignee !== user.id) return false;
      if (assigneeFilter === "unassigned" && task.assignee) return false;
      if (assigneeFilter !== "all" && assigneeFilter !== "me" && assigneeFilter !== "unassigned" && task.assignee !== assigneeFilter) return false;
      if (query && !`${task.name} ${task.tags.join(" ")} ${task.description}`.toLowerCase().includes(query.toLowerCase())) return false;
      return true;
    });

    if (sortBy === "due-date") {
      result = [...result].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
    } else if (sortBy === "priority") {
      result = [...result].sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority));
    } else if (sortBy === "recent") {
      result = [...result].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }
    return result;
  }, [tasks, showArchived, showClosed, showSubtasks, view, navigation, activeList, user.id, activeSprint, statusFilter, priorityFilter, assigneeFilter, query, sortBy]);

  const selectedTask = tasks.find((task) => task._id === selectedTaskId) || null;

  async function createTask(name: string, status: Status = "todo", details: NewTaskDetails = {}) {
    setBusy(true);
    try {
      const created = await api.createTask(project._id, name, activeList, activeSprint, {
        status,
        assignee: user.id,
        ...details,
      });
      onTasksChange((previous) => [...previous, created]);
      setModal(null);
      setModalValue("");
      setNewTaskImages([]);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not create task.");
    } finally {
      setBusy(false);
    }
  }

  function openTaskModal(status: Status = "todo") {
    if (!canCreateTasks) return;
    setNewTaskStatus(status);
    setNewTaskAssignee(user.id);
    setNewTaskStartDate("");
    setNewTaskDueDate("");
    setNewTaskPriority("none");
    setNewTaskTags("");
    setNewTaskDescription("");
    setNewTaskImages([]);
    setModal("task");
    setModalValue("");
  }

  async function addTaskImages(files: File[]) {
    setImageProcessing(true);
    const nextImages = [...newTaskImages];
    let totalBytes = nextImages.reduce((total, image) => total + image.size, 0);
    try {
      for (const file of files) {
        if (!allowedTaskImageTypes.includes(file.type)) {
          onError("Choose PNG, JPEG, WebP, or GIF images.");
          continue;
        }
        if (!file.size || file.size > maxTaskImageBytes) {
          onError("Each image must be larger than 0 bytes and smaller than 3 MB.");
          continue;
        }
        if (nextImages.length >= maxTaskImages) {
          onError("Add no more than 5 images to a task.");
          break;
        }
        if (totalBytes + file.size > maxTaskImageTotalBytes) {
          onError("Task images must total no more than 6 MB.");
          continue;
        }
        try {
          nextImages.push(await readTaskImage(file));
          totalBytes += file.size;
        } catch (reason) {
          onError(reason instanceof Error ? reason.message : "Could not read the selected image.");
        }
      }
      setNewTaskImages(nextImages);
    } finally {
      setImageProcessing(false);
    }
  }

  function pasteTaskImages(event: ClipboardEvent<HTMLFormElement>) {
    const files = Array.from(event.clipboardData.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
    if (!files.length) return;
    event.preventDefault();
    void addTaskImages(files);
  }

  async function updateTask(task: Task, patch: Partial<Task>) {
    if (!canMoveTasks) return;
    try {
      const updated = await api.updateTask(task._id, patch);
      if (updated.status === "done" && updated.recurrence !== "none") {
        onTasksChange(await api.tasks(project._id));
      } else {
        onTasksChange((previous) => previous.map((item) => item._id === updated._id ? updated : item));
      }
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not update task.");
    }
  }

  async function updateTaskDetails(task: Task, patch: Partial<Task>) {
    if (!isAdmin) return;
    try {
      const updated = await api.updateTask(task._id, patch);
      onTasksChange((previous) => previous.map((item) => item._id === updated._id ? updated : item));
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not update task details.");
    }
  }

  async function updateSelectedTaskStatuses(taskIds: string[], status: Status): Promise<boolean> {
    if (!canMoveTasks) return false;
    const selectedIds = new Set(taskIds);
    const tasksToUpdate = tasks.filter((task) => selectedIds.has(task._id) && task.status !== status);
    if (!tasksToUpdate.length) return true;

    const results = await Promise.allSettled(tasksToUpdate.map((task) => api.updateTask(task._id, { status })));
    const updatedTasks = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : []);
    const failedUpdates = results.filter((result): result is PromiseRejectedResult => result.status === "rejected");

    if (updatedTasks.length) {
      onTasksChange((previous) => previous.map((task) => updatedTasks.find((updated) => updated._id === task._id) || task));
    }

    let refreshFailed = false;
    if (updatedTasks.some((task) => task.status === "done" && task.recurrence !== "none")) {
      try {
        onTasksChange(await api.tasks(project._id));
      } catch (reason) {
        refreshFailed = true;
        onError(reason instanceof Error ? reason.message : "Could not refresh recurring tasks.");
      }
    }

    if (failedUpdates.length) {
      const reason: unknown = failedUpdates[0]?.reason;
      onError(reason instanceof Error
        ? `Could not update ${failedUpdates.length} selected task${failedUpdates.length === 1 ? "" : "s"}: ${reason.message}`
        : `Could not update ${failedUpdates.length} selected task${failedUpdates.length === 1 ? "" : "s"}.`);
    }
    return failedUpdates.length === 0 && !refreshFailed;
  }

  function mergeTask(updated: Task) {
    onTasksChange((previous) => previous.some((item) => item._id === updated._id)
      ? previous.map((item) => item._id === updated._id ? updated : item)
      : [...previous, updated]);
  }

  async function createCollectionItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isAdmin) return;
    const name = modalValue.trim();
    if (!name) return;
    setBusy(true);
    try {
      const updated = modal === "list"
        ? await api.createList(project._id, name)
        : await api.createSprint(project._id, name);
      onProjectChange(updated);
      if (modal === "list") setActiveList(name);
      else setActiveSprint(name);
      setModal(null);
      setModalValue("");
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not add that item.");
    } finally {
      setBusy(false);
    }
  }

  async function dropTask(event: DragEvent, status: Status) {
    event.preventDefault();
    if (!canMoveTasks) return;
    const id = event.dataTransfer.getData("text/plain");
    const task = tasks.find((item) => item._id === id);
    if (task && task.status !== status) await updateTask(task, { status });
  }

  async function openInvite() {
    if (!isAdmin) return;
    setInviteOpen(true);
    setInviteUrl("");
    setCopiedInvite(false);
    setInviteRole("member");
    setInviteEmail("");
    try {
      const currentMembers = await api.workspaceMembers(workspace._id);
      setMembers(currentMembers);
      setMembersWorkspaceId(workspace._id);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not load workspace members.");
    }
  }

  async function generateInvite() {
    setInviteLoading(true);
    setInviteUrl("");
    setCopiedInvite(false);
    try {
      const invitation = await api.createInvitation(workspace._id, inviteRole, inviteEmail.trim());
      setInviteUrl(invitation.url);
      setInviteExpiresAt(invitation.expiresAt);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not create an invite link.");
    } finally {
      setInviteLoading(false);
    }
  }

  async function copyInvite() {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not copy the invite link.");
    }
  }

  async function openNotification(workspaceId: string, projectId: string, taskId: string) {
    await onOpenNotification(workspaceId, projectId, taskId);
    setSelectedTaskId(taskId);
    setNavigation("Project");
  }

  const inboxCount = tasks.reduce((count, task) => count + task.comments.length, 0);

  return (
    <div className={`workspace-shell ${sidebarOpen ? "sidebar-open" : ""}`} data-theme={resolvedTheme}>
      <aside className="workspace-sidebar">
        <div className="sidebar-workspace">
          <div className="sidebar-workspace-logo">{workspace.logo}</div>
          <div className="sidebar-workspace-info"><strong>{workspace.name}</strong><span>Free plan</span></div>
          <button className="sidebar-chevron" title="Workspace menu" onClick={() => setWorkspaceMenuOpen(!workspaceMenuOpen)}><ChevronDown size={15} /></button>
          {workspaceMenuOpen && <div className="workspace-menu">
            {workspaces.length > 1 && <div className="workspace-switcher">{workspaces.map((item) => <button key={item._id} className={item._id === workspace._id ? "current" : ""} onClick={() => { setWorkspaceMenuOpen(false); onSelectWorkspace(item._id); }}><span>{item.logo}</span>{item.name}</button>)}</div>}
            <button onClick={() => { setWorkspaceMenuOpen(false); setPeopleOpen(true); }}><UserRound size={14} /> People</button>
            {isAdmin
              ? <button onClick={() => { setWorkspaceMenuOpen(false); void openInvite(); }}><UserRound size={14} /> Invite people</button>
              : <button onClick={() => { setWorkspaceMenuOpen(false); setMemberRequestOpen(true); }}><UserRound size={14} /> Request addition</button>}
            {isAdmin && <button onClick={onNewProject}><Plus size={14} /> New project</button>}
            <button onClick={async () => { try { await onSignOut(); } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not sign out."); } }}><LogOut size={14} /> Sign out</button>
          </div>}
        </div>
        <nav className="main-navigation" aria-label="Main navigation">
          <SidebarLink active={navigation === "Overview"} icon={<LayoutDashboard size={16} />} label="Overview" onClick={() => setNavigation("Overview")} />
          <SidebarLink active={navigation === "Inbox"} icon={<Inbox size={16} />} label="Inbox" badge={inboxCount || undefined} onClick={() => setNavigation("Inbox")} />
          <SidebarLink active={navigation === "My Tasks"} icon={<CircleUserRound size={16} />} label="My Tasks" onClick={() => setNavigation("My Tasks")} />
        </nav>
        <div className="sidebar-projects-heading"><span>PROJECTS</span>{isAdmin && <button aria-label="Add project" onClick={onNewProject}><Plus size={16} /></button>}</div>
        <button className="sidebar-project-name" onClick={() => setNavigation("Project")}><span className="project-color-bullet" style={{ backgroundColor: project.color }} /><strong>{project.name}</strong><ChevronDown size={14} /></button>
        <div className="sidebar-project-links">
          {project.lists.map((listName) => (
            <button key={listName} className={`sidebar-link ${navigation === "Project" && activeList === listName ? "selected" : ""}`} onClick={() => { setActiveList(listName); setActiveSprint(""); setNavigation("Project"); setView("List"); }}>
              <List size={15} /><span>{listName}</span>
            </button>
          ))}
          {project.sprints.map((sprint) => (
            <button key={sprint} className={`sidebar-link sprint-link ${activeSprint === sprint ? "selected" : ""}`} onClick={() => { setActiveSprint(sprint); setNavigation("Project"); }}>
              <Activity size={14} /><span>{sprint}</span>
            </button>
          ))}
          {isAdmin && <button className="sidebar-link muted-link" onClick={() => { setModal("sprint"); setModalValue(""); }}><span className="sidebar-plus">⌁</span><span>Create sprint</span></button>}
          {isAdmin && <button className="sidebar-link muted-link" onClick={() => { setModal("list"); setModalValue(""); }}><Plus size={14} /><span>Add list</span></button>}
        </div>
        <div className="sidebar-bottom">
          <button className="sidebar-help"><CircleHelp size={15} /> Help center</button>
          <button className="sidebar-user" aria-expanded={profileMenuAnchor === "sidebar"} onClick={() => setProfileMenuAnchor(profileMenuAnchor === "sidebar" ? null : "sidebar")}>
            <Avatar user={user} />
            <span><strong>{user.name}</strong><small>{user.email}</small></span>
            <ChevronDown size={14} />
          </button>
          {profileMenuAnchor === "sidebar" && <ProfileMenu onSettings={() => { setProfileMenuAnchor(null); setSettingsOpen(true); }} onSignOut={() => void signOutFromProfile()} />}
        </div>
      </aside>

      <main className="workspace-main">
        <header className="workspace-topbar">
          <button className="mobile-menu" aria-label="Toggle navigation" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={19} /></button>
          <div className="topbar-breadcrumb"><span className="breadcrumb-dot" style={{ backgroundColor: project.color }} />{project.name}<ChevronRight size={13} /><strong>{navigation === "Project" ? activeList : navigation}</strong></div>
          <div className="topbar-actions"><NotificationCenter unreadCount={unreadCount} onUnreadCountChange={setUnreadCount} onOpenTask={openNotification} onMembersChange={() => { void refreshMembers().catch((reason) => onError(reason instanceof Error ? reason.message : "Could not refresh workspace members.")); }} onError={onError} preferences={notificationPreferences} /><button title="Workspace help" onClick={() => onError("TeamOrbit help will be available here.")}><Ellipsis size={18} /></button><label className="global-search"><Search size={15} /><input placeholder="Search…" value={query} onChange={(event) => setQuery(event.target.value)} /><kbd><Command size={11} /> K</kbd></label><div className="topbar-profile"><button className="topbar-avatar" title={user.name} aria-expanded={profileMenuAnchor === "topbar"} onClick={() => setProfileMenuAnchor(profileMenuAnchor === "topbar" ? null : "topbar")}><Avatar user={user} /></button>{profileMenuAnchor === "topbar" && <ProfileMenu className="profile-menu-topbar" onSettings={() => { setProfileMenuAnchor(null); setSettingsOpen(true); }} onSignOut={() => void signOutFromProfile()} />}</div></div>
        </header>

        {navigation === "Overview" ? (
          <OverviewView project={project} tasks={tasks} members={members} userId={user.id} canEditDetails={isAdmin} onUpdateTask={updateTaskDetails} canCreateTask={canCreateTasks} onOpenTask={setSelectedTaskId} onCreateTask={() => openTaskModal()} />
        ) : (
          <section className="project-view">
            <div className="project-view-heading">
              <div><p className="workspace-eyebrow">{workspace.name} <ChevronRight size={12} /> {project.name}</p><h1>{navigation === "Project" ? activeList : navigation}</h1></div>
              <div className="project-heading-actions">{isAdmin && <button className="invite-button" onClick={() => void openInvite()}><Plus size={15} /> Invite</button>}</div>
            </div>

            {navigation === "Project" && (
              <div className="view-tabs">
                {(["Board", "List", "Calendar"] as ViewMode[]).map((item) => (
                  <button key={item} className={view === item ? "active" : ""} onClick={() => setView(item)}>
                    {item === "Board" ? <Layers3 size={15} /> : item === "List" ? <List size={15} /> : <CalendarDays size={15} />}{item}
                  </button>
                ))}
              </div>
            )}

            <div className="task-toolbar">
              <label className="task-search"><Search size={15} /><input placeholder="Search tasks…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
              <Dropdown ariaLabel="Filter by status" className="task-toolbar-dropdown" value={statusFilter} onChange={setStatusFilter} options={[{ value: "all", label: "Status" }, ...statuses.map((status) => ({ value: status, label: statusNames[status] }))]} />
              <Dropdown ariaLabel="Filter by priority" className="task-toolbar-dropdown" value={priorityFilter} onChange={setPriorityFilter} options={[{ value: "all", label: "Priority" }, ...priorities.map((priority) => ({ value: priority, label: priorityNames[priority] }))]} />
              <Dropdown ariaLabel="Filter by assignee" className="task-toolbar-dropdown" value={assigneeFilter} onChange={setAssigneeFilter} options={[{ value: "all", label: "Assignee" }, { value: "me", label: "Me" }, { value: "unassigned", label: "Unassigned" }, ...members.map((member) => ({ value: member.id, label: member.name }))]} />
              <span className="toolbar-divider" />
              <label className="toolbar-select"><ArrowDownWideNarrow size={14} /><Dropdown ariaLabel="Sort tasks" className="toolbar-sort-dropdown" value={sortBy} onChange={setSortBy} options={[{ value: "none", label: "Sort: None" }, { value: "due-date", label: "Due date" }, { value: "priority", label: "Priority" }, { value: "recent", label: "Recently updated" }]} /></label>
              <button className={`archive-toggle ${showArchived ? "active" : ""}`} onClick={() => setShowArchived(!showArchived)} title="Show archived tasks"><Archive size={15} /><span>Archived</span></button>
              {canCreateTasks && view !== "List" && <button className="create-task-button" onClick={() => openTaskModal()}><Plus size={16} /> Create task</button>}
            </div>

            {navigation === "Inbox" ? (
              <InboxView tasks={visibleTasks} members={members} userId={user.id} canEditDetails={isAdmin} onUpdateTask={updateTaskDetails} onOpenTask={setSelectedTaskId} />
            ) : navigation === "My Tasks" ? (
              <MyTasksView tasks={visibleTasks} members={members} userId={user.id} canEditDetails={isAdmin} onUpdateTask={updateTaskDetails} onOpenTask={setSelectedTaskId} />
            ) : view === "Board" ? (
              <BoardView tasks={visibleTasks} members={members} userId={user.id} canEditDetails={isAdmin} onUpdateTask={updateTaskDetails} canMoveTasks={canMoveTasks} canCreateTasks={canCreateTasks} isAdmin={isAdmin} onOpenTask={setSelectedTaskId} onAddTask={openTaskModal} onAddGroup={() => { setModal("list"); setModalValue(""); }} onDropTask={dropTask} />
            ) : view === "List" ? (
              <ListView
                tasks={visibleTasks}
                members={members}
                userId={user.id}
                groupBy={groupBy}
                onGroupByChange={setGroupBy}
                showClosed={showClosed}
                onShowClosedChange={setShowClosed}
                showSubtasks={showSubtasks}
                onShowSubtasksChange={setShowSubtasks}
                columns={listColumns}
                onColumnsChange={setListColumns}
                canMoveTasks={canMoveTasks}
                canCreateTasks={canCreateTasks}
                canEditDetails={isAdmin}
                onOpenTask={setSelectedTaskId}
                onCreateFullTask={(status) => openTaskModal(status)}
                onUpdateTask={updateTaskDetails}
                onBulkStatusChange={updateSelectedTaskStatuses}
              />
            ) : (
              <CalendarView tasks={visibleTasks} members={members} userId={user.id} canEditDetails={isAdmin} onUpdateTask={updateTaskDetails} month={month} onMonthChange={setMonth} onOpenTask={setSelectedTaskId} />
            )}
          </section>
        )}
      </main>

      {selectedTask && <TaskDetail task={selectedTask} tasks={tasks} user={user} role={currentRole} project={project} onClose={() => setSelectedTaskId(null)} onUpdated={mergeTask} onRefreshTasks={onTasksChange} onDeleted={(id) => { onTasksChange((previous) => previous.filter((item) => item._id !== id && item.parentTask !== id)); setSelectedTaskId(null); }} onError={onError} />}

      {peopleOpen && <WorkspacePeopleDialog workspace={workspace} user={user} role={currentRole} members={members} onClose={() => setPeopleOpen(false)} onMembersChange={(updated) => { setMembers(updated); setMembersWorkspaceId(workspace._id); }} onError={onError} />}
      {memberRequestOpen && <MemberRequestDialog workspace={workspace} onClose={() => setMemberRequestOpen(false)} onError={onError} />}
      {settingsOpen && <SettingsDialog user={user} workspace={workspace} members={members} theme={themePreference} notifications={notificationPreferences} onThemeChange={changeThemePreference} onNotificationsChange={changeNotificationPreferences} onManageMembers={() => { setSettingsOpen(false); setPeopleOpen(true); }} onClose={() => setSettingsOpen(false)} />}

      {inviteOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setInviteOpen(false); }}>
          <section className="workspace-modal invite-modal" role="dialog" aria-modal="true" aria-labelledby="invite-title">
            <header><div><span className="modal-icon"><UserRound size={18} /></span><div><h2 id="invite-title">Invite people</h2><p>Share a secure link to join {workspace.name}.</p></div></div><button aria-label="Close invite dialog" onClick={() => setInviteOpen(false)}><X size={18} /></button></header>
            {inviteLoading ? <p className="invite-loading">Creating a one-time invite link…</p> : inviteUrl ? (
              <>
                <label className="invite-link-label" htmlFor="invite-link">INVITE LINK · EXPIRES {new Date(inviteExpiresAt).toLocaleDateString()}</label>
                <div className="invite-link-row"><input id="invite-link" value={inviteUrl} readOnly /><button className="small-primary" onClick={() => void copyInvite()}>{copiedInvite ? "Copied" : "Copy link"}</button></div>
                <p className="invite-note">{inviteEmail.trim() ? `This one-time link is bound to ${inviteEmail.trim()}.` : "Anyone with this link can join once. Share it only with people you trust."}</p>
                <button className="modal-cancel" onClick={() => setInviteUrl("")}>Create another link</button>
                <div className="invite-members"><strong>Workspace members <span>{members.length}</span></strong>{members.map((member) => <div key={member.id}><Avatar user={member} /><span>{member.name}<small>{member.email}</small></span><em>{member.role}</em></div>)}</div>
              </>
            ) : (
              <div className="invite-form">
                <label htmlFor="invite-email">EMAIL (OPTIONAL)</label>
                <input id="invite-email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="Bind the link to one email address" />
                <label htmlFor="invite-role">WORKSPACE ROLE</label>
                <Dropdown ariaLabel="Workspace role" className="invite-role-dropdown" value={inviteRole} onChange={(value) => setInviteRole(value as WorkspaceMember["role"])} options={[{ value: "admin", label: "Admin" }, { value: "member", label: "Member" }, { value: "viewer", label: "Viewer" }]} />
                <p className="invite-note">Links expire in 7 days and can be used once. An email-bound link can only be accepted by that account.</p>
                <button className="small-primary" disabled={inviteLoading || Boolean(inviteEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inviteEmail.trim()))} onClick={() => void generateInvite()}>Generate invite link</button>
                <div className="invite-members"><strong>Workspace members <span>{members.length}</span></strong>{members.map((member) => <div key={member.id}><Avatar user={member} /><span>{member.name}<small>{member.email}</small></span><em>{member.role}</em></div>)}</div>
              </div>
            )}
          </section>
        </div>
      )}

      {modal && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section className="workspace-modal" role="dialog" aria-modal="true">
            <header><div><span className="modal-icon">{modal === "task" ? <Check size={18} /> : modal === "list" ? <List size={18} /> : <Activity size={18} />}</span><div><h2>{modal === "task" ? "Create a task" : modal === "list" ? "Add a list" : "Create a sprint"}</h2><p>{modal === "task" ? `Add work to ${activeList}.` : modal === "list" ? "Keep another area of work organized." : "Give your team a time-boxed goal."}</p></div></div><button aria-label="Close dialog" onClick={() => setModal(null)}><X size={18} /></button></header>
            <form onSubmit={modal === "task" ? (event) => {
              event.preventDefault();
              void createTask(modalValue.trim(), newTaskStatus, {
                assignee: newTaskAssignee || null,
                startDate: newTaskStartDate || null,
                dueDate: newTaskDueDate || null,
                priority: newTaskPriority,
                tags: newTaskTags.split(",").map((tag) => tag.trim()).filter(Boolean),
                description: newTaskDescription,
                attachments: newTaskImages,
              });
            } : createCollectionItem} onPaste={modal === "task" ? pasteTaskImages : undefined}>
              {modal === "task" ? (
                <>
                  <label htmlFor="modal-value">TASK NAME</label>
                  <input id="modal-value" autoFocus maxLength={200} value={modalValue} onChange={(event) => setModalValue(event.target.value)} placeholder="e.g. Prepare launch checklist" required />
                  <div className="task-create-grid">
                    <label>STATUS<Dropdown ariaLabel="Task status" className="task-create-dropdown" value={newTaskStatus} onChange={(value) => setNewTaskStatus(value as Status)} options={statuses.map((status) => ({ value: status, label: statusNames[status] }))} /></label>
                    <label>ASSIGNEE / HANDOVER<Dropdown ariaLabel="Task assignee or handover" className="task-create-dropdown" value={newTaskAssignee} onChange={setNewTaskAssignee} options={[{ value: "", label: "Unassigned" }, ...members.map((member) => ({ value: member.id, label: member.id === user.id ? "Me" : member.name }))]} /></label>
                    <label htmlFor="new-task-start-date">START DATE<input id="new-task-start-date" type="date" value={newTaskStartDate} onChange={(event) => setNewTaskStartDate(event.target.value)} /></label>
                    <label htmlFor="new-task-due-date">DUE DATE<input id="new-task-due-date" type="date" value={newTaskDueDate} onChange={(event) => setNewTaskDueDate(event.target.value)} /></label>
                    <label>PRIORITY<Dropdown ariaLabel="Task priority" className="task-create-dropdown" value={newTaskPriority} onChange={(value) => setNewTaskPriority(value as Task["priority"])} options={priorities.map((priority) => ({ value: priority, label: priorityNames[priority] }))} /></label>
                    <label htmlFor="new-task-tags">TAGS<input id="new-task-tags" value={newTaskTags} onChange={(event) => setNewTaskTags(event.target.value)} placeholder="Comma-separated" /></label>
                  </div>
                  <label htmlFor="new-task-description">DESCRIPTION</label>
                  <textarea id="new-task-description" className="task-create-description" value={newTaskDescription} onChange={(event) => setNewTaskDescription(event.target.value)} maxLength={10000} placeholder="Add context for your team…" />
                  <div className="task-image-section">
                    <div className="task-image-heading"><strong>Images</strong><span>Paste a screenshot anywhere in this form, or attach up to 5 images.</span></div>
                    <label className="task-image-picker"><ImagePlus size={15} /> Add images
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple onChange={(event) => {
                        const files = Array.from(event.currentTarget.files || []);
                        event.currentTarget.value = "";
                        void addTaskImages(files);
                      }} />
                    </label>
                    {newTaskImages.length > 0 && <div className="task-image-previews">{newTaskImages.map((image, index) => (
                      <div className="task-image-preview" key={`${image.name}-${index}`}>
                        <img src={image.dataUrl} alt={image.name} />
                        <span title={image.name}>{image.name}</span>
                        <button type="button" aria-label={`Remove ${image.name}`} onClick={() => setNewTaskImages((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={13} /></button>
                      </div>
                    ))}</div>}
                    <p className="task-image-limit">PNG, JPEG, WebP or GIF · 3 MB each · 6 MB total</p>
                  </div>
                  {project.sprints.length > 0 && <p className="modal-hint">{activeSprint ? `This task will be added to ${activeSprint}.` : "Choose a sprint from the sidebar to assign this task."}</p>}
                </>
              ) : (
                <>
                  <label htmlFor="modal-value">{modal === "list" ? "LIST NAME" : "SPRINT NAME"}</label>
                  <input id="modal-value" autoFocus maxLength={50} value={modalValue} onChange={(event) => setModalValue(event.target.value)} placeholder={modal === "list" ? "e.g. Marketing" : "e.g. Sprint 1"} required />
                </>
              )}
              <footer><button type="button" className="modal-cancel" onClick={() => setModal(null)}>Cancel</button><button className="small-primary" disabled={busy || imageProcessing || !modalValue.trim()}>{imageProcessing ? "Reading images…" : busy ? "Saving…" : modal === "task" ? "Create task" : modal === "list" ? "Add list" : "Create sprint"}</button></footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function Avatar({ user }: { user: User }) {
  return user.picture ? <img className="user-avatar" src={user.picture} alt="" /> : <span className="user-avatar avatar-fallback">{user.name[0]?.toUpperCase()}</span>;
}

function ProfileMenu({ onSettings, onSignOut, className = "" }: { onSettings: () => void; onSignOut: () => void; className?: string }) {
  return (
    <div className={`profile-menu ${className}`}>
      <button onClick={onSettings}><Settings size={15} /> Settings</button>
      <button onClick={onSignOut}><LogOut size={15} /> Sign out</button>
    </div>
  );
}

function SidebarLink({ active, icon, label, badge, onClick }: { active: boolean; icon: React.ReactNode; label: string; badge?: number; onClick: () => void }) {
  return <button className={`sidebar-link ${active ? "selected" : ""}`} onClick={onClick}>{icon}<span>{label}</span>{badge ? <small>{badge}</small> : null}</button>;
}

function BoardView({ tasks, members, userId, canEditDetails, onUpdateTask, canMoveTasks, canCreateTasks, isAdmin, onOpenTask, onAddTask, onAddGroup, onDropTask }: { tasks: Task[]; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>; canMoveTasks: boolean; canCreateTasks: boolean; isAdmin: boolean; onOpenTask: (id: string) => void; onAddTask: (status: Status) => void; onAddGroup: () => void; onDropTask: (event: DragEvent, status: Status) => void }) {
  return (
    <div className="board-scroll">
      <div className="board-columns">
        {statuses.map((status) => {
          const items = tasks.filter((task) => task.status === status);
          return (
            <section key={status} className={`board-column column-${status}`} onDragOver={canMoveTasks ? (event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
            } : undefined} onDrop={canMoveTasks ? (event) => onDropTask(event, status) : undefined}>
              <header className="column-heading"><span className={`status-dot status-dot-${status}`} /><strong>{statusNames[status]}</strong><small>{items.length}</small></header>
              <div className="column-task-list">
                {items.map((task) => <TaskCard key={task._id} task={task} members={members} userId={userId} canEditDetails={canEditDetails} onUpdateTask={onUpdateTask} canMoveTasks={canMoveTasks} onOpen={() => onOpenTask(task._id)} />)}
              </div>
              {canCreateTasks && <button className="add-task-inline" onClick={() => onAddTask(status)}><Plus size={15} /> Add task</button>}
            </section>
          );
        })}
        {isAdmin && <button className="add-group-button" onClick={onAddGroup}><Plus size={15} /> Add group</button>}
      </div>
    </div>
  );
}

function TaskCard({ task, members, userId, canEditDetails, onUpdateTask, canMoveTasks, onOpen }: { task: Task; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>; canMoveTasks: boolean; onOpen: () => void }) {
  return (
    <article className="task-card" aria-label={task.name} draggable={canMoveTasks} onDragStart={canMoveTasks ? (event) => {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", task._id);
    } : undefined} onClick={onOpen} tabIndex={0} onKeyDown={(event) => { if (event.target === event.currentTarget && event.key === "Enter") onOpen(); }}>
      <div className="task-card-title"><span className={`task-checkbox status-dot-${task.status}`} />{task.name}</div>
      <div className="task-card-tags">{task.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
      <div className="task-card-bottom"><small>#{task._id.slice(-5)}</small><TaskQuickActions task={task} members={members} userId={userId} canEditDetails={canEditDetails} onUpdateTask={onUpdateTask} /></div>
    </article>
  );
}

function TaskQuickActions({ task, members, userId, canEditDetails, onUpdateTask }: { task: Task; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void> }) {
  const [dateOpen, setDateOpen] = useState(false);
  const date = task.dueDate?.slice(0, 10) || "";

  function stopInteraction(event: React.SyntheticEvent) {
    event.stopPropagation();
  }

  return (
    <div className="task-quick-actions" onClick={stopInteraction} onKeyDown={stopInteraction}>
      <Dropdown
        ariaLabel={`Assignee for ${task.name}`}
        className="quick-action-dropdown quick-assignee-dropdown"
        disabled={!canEditDetails}
        value={task.assignee || ""}
        onChange={(value) => { void onUpdateTask(task, { assignee: value || null }); }}
        options={[{ value: "", label: "Unassigned" }, ...members.map((member) => ({ value: member.id, label: member.id === userId ? "Me" : member.name }))]}
      />
      <div className="quick-date-control">
        <button type="button" className="quick-date-trigger" disabled={!canEditDetails} aria-label={`Due date for ${task.name}`} aria-expanded={dateOpen} onClick={() => setDateOpen(!dateOpen)}>
          <CalendarDays size={12} /><span>{date ? formatDate(date) : "Due date"}</span>
        </button>
        {dateOpen && <div className="quick-date-popover">
          <input aria-label={`Due date for ${task.name}`} type="date" value={date} disabled={!canEditDetails} onChange={(event) => {
            void onUpdateTask(task, { dueDate: event.target.value || null });
            setDateOpen(false);
          }} />
          <button type="button" disabled={!canEditDetails || !date} onClick={() => {
            void onUpdateTask(task, { dueDate: null });
            setDateOpen(false);
          }}>Clear date</button>
        </div>}
      </div>
      <Dropdown
        ariaLabel={`Priority for ${task.name}`}
        className={`quick-action-dropdown quick-priority-dropdown priority-${task.priority}`}
        disabled={!canEditDetails}
        value={task.priority}
        onChange={(value) => { void onUpdateTask(task, { priority: value as Task["priority"] }); }}
        options={priorities.map((priority) => ({ value: priority, label: priorityNames[priority] }))}
      />
    </div>
  );
}

function ListView({
  tasks,
  members,
  userId,
  groupBy,
  onGroupByChange,
  showClosed,
  onShowClosedChange,
  showSubtasks,
  onShowSubtasksChange,
  columns,
  onColumnsChange,
  canMoveTasks,
  canCreateTasks,
  canEditDetails,
  onOpenTask,
  onCreateFullTask,
  onUpdateTask,
  onBulkStatusChange,
}: {
  tasks: Task[];
  members: WorkspaceMember[];
  userId: string;
  groupBy: string;
  onGroupByChange: (group: string) => void;
  showClosed: boolean;
  onShowClosedChange: (show: boolean) => void;
  showSubtasks: boolean;
  onShowSubtasksChange: (show: boolean) => void;
  columns: ListColumn[];
  onColumnsChange: (columns: ListColumn[]) => void;
  canMoveTasks: boolean;
  canCreateTasks: boolean;
  canEditDetails: boolean;
  onOpenTask: (id: string) => void;
  onCreateFullTask: (status?: Status) => void;
  onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>;
  onBulkStatusChange: (taskIds: string[], status: Status) => Promise<boolean>;
}) {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<{ taskId: string; field: "assignee" | "startDate" | "dueDate" | "priority" } | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [updatingSelectedTasks, setUpdatingSelectedTasks] = useState(false);
  const displayedStatuses = showClosed ? statuses : statuses.filter((status) => status !== "done");
  const groups = groupBy === "status"
    ? displayedStatuses.map((status) => ({ status, items: tasks.filter((task) => task.status === status) }))
    : [{ status: "all" as const, items: tasks }];

  useEffect(() => {
    const visibleTaskIds = new Set(tasks.map((task) => task._id));
    setSelectedTaskIds((current) => current.filter((id) => visibleTaskIds.has(id)));
  }, [tasks]);

  async function applySelectedStatus(status: Status) {
    if (updatingSelectedTasks || !selectedTaskIds.length) return;
    setUpdatingSelectedTasks(true);
    try {
      if (await onBulkStatusChange(selectedTaskIds, status)) setSelectedTaskIds([]);
    } finally {
      setUpdatingSelectedTasks(false);
    }
  }
  const columnTracks: Record<ListColumn, string> = {
    Assignee: "minmax(115px, 150px)",
    "Start date": "minmax(110px, 135px)",
    "Due date": "minmax(110px, 135px)",
    Priority: "minmax(100px, 125px)",
    Tags: "minmax(110px, 1fr)",
  };
  const gridTemplateColumns = `28px minmax(220px, 1fr) ${columns.map((column) => columnTracks[column]).join(" ")} 32px`;

  function saveCell(task: Task, field: "assignee" | "startDate" | "dueDate" | "priority", value: string) {
    const patch: Partial<Task> = field === "assignee"
      ? { assignee: value || null }
      : field === "startDate" || field === "dueDate"
        ? { [field]: value || null }
        : { priority: value as Task["priority"] };
    void onUpdateTask(task, patch);
    setEditingCell(null);
  }

  function setQuickDate(task: Task, field: "startDate" | "dueDate", offset: number | "weekend") {
    if (offset === "weekend") {
      const date = new Date();
      date.setDate(date.getDate() + ((6 - date.getDay() + 7) % 7));
      saveCell(task, field, localDateKey(date));
      return;
    }
    const date = new Date();
    date.setDate(date.getDate() + offset);
    saveCell(task, field, localDateKey(date));
  }

  function renderAssigneeCell(task: Task) {
    const member = members.find((candidate) => candidate.id === task.assignee);
    const isEditing = editingCell?.taskId === task._id && editingCell.field === "assignee";
    if (isEditing) {
      return <div onClick={(event) => event.stopPropagation()}><Dropdown ariaLabel={`Assignee for ${task.name}`} className="list-assignee-dropdown" value={task.assignee || ""} onChange={(value) => saveCell(task, "assignee", value)} options={[{ value: "", label: "Unassigned" }, ...members.map((candidate) => ({ value: candidate.id, label: candidate.id === userId ? "Me" : candidate.name }))]} /></div>;
    }
    const label = member ? member.id === userId ? "Me" : member.name : "Unassigned";
    return <button className="list-cell-trigger assignee-trigger" title={canEditDetails ? "Change assignee" : label} disabled={!canEditDetails} onClick={() => setEditingCell({ taskId: task._id, field: "assignee" })}>
      {member ? <span className="list-member-avatar">{member.picture ? <img src={member.picture} alt="" /> : member.name[0]?.toUpperCase()}</span> : <UserRound size={15} />}
      <span>{label}</span>
    </button>;
  }

  function renderDateCell(task: Task, field: "startDate" | "dueDate") {
    const value = task[field]?.slice(0, 10) || "";
    const isEditing = editingCell?.taskId === task._id && editingCell.field === field;
    if (isEditing) {
      return <div className="list-cell-popover date-cell-popover" onClick={(event) => event.stopPropagation()}>
        <header><strong>{field === "startDate" ? "Start date" : "Due date"}</strong><button aria-label="Close date picker" onClick={() => setEditingCell(null)}><X size={14} /></button></header>
        <input type="date" aria-label={`${field === "startDate" ? "Start" : "Due"} date for ${task.name}`} value={value} onChange={(event) => saveCell(task, field, event.target.value)} />
        <div className="date-quick-options">
          <button onClick={() => setQuickDate(task, field, 0)}>Today</button>
          <button onClick={() => setQuickDate(task, field, 1)}>Tomorrow</button>
          <button onClick={() => setQuickDate(task, field, "weekend")}>This weekend</button>
          <button onClick={() => setQuickDate(task, field, 7)}>Next week</button>
          <button onClick={() => saveCell(task, field, "")}>Clear</button>
        </div>
      </div>;
    }
    return <button className="list-cell-trigger date-trigger" title={canEditDetails ? "Set date" : value ? formatDate(value) : "No date"} disabled={!canEditDetails} onClick={() => setEditingCell({ taskId: task._id, field })}>
      <CalendarDays size={14} /><span>{value ? formatDate(value) : "Set date"}</span>
    </button>;
  }

  function renderPriorityCell(task: Task) {
    const isEditing = editingCell?.taskId === task._id && editingCell.field === "priority";
    if (isEditing) {
      return <div className="list-cell-popover priority-cell-popover" onClick={(event) => event.stopPropagation()}>
        <strong>Priority</strong>
        {priorities.map((priority) => <button key={priority} className={`priority-option priority-${priority}`} onClick={() => saveCell(task, "priority", priority)}><Flag size={13} />{priorityNames[priority]}</button>)}
      </div>;
    }
    return <button className={`list-cell-trigger priority-trigger priority-${task.priority}`} title={canEditDetails ? "Change priority" : priorityNames[task.priority]} disabled={!canEditDetails} onClick={() => setEditingCell({ taskId: task._id, field: "priority" })}>
      <Flag size={14} /><span>{task.priority === "none" ? "Set priority" : priorityNames[task.priority]}</span>
    </button>;
  }

  function renderTaskRow(task: Task) {
    const isSubtask = Boolean(task.parentTask);
    const isSelected = selectedTaskIds.includes(task._id);
    return <div className={`list-row ${isSubtask ? "subtask-row" : ""} ${isSelected ? "selected" : ""}`} key={task._id} style={{ gridTemplateColumns }}>
      {canMoveTasks
        ? <button
          type="button"
          className={`list-check task-selector status-${task.status} ${isSelected ? "selected" : ""}`}
          aria-label={isSelected ? `Deselect ${task.name}` : `Select ${task.name}`}
          aria-pressed={isSelected}
          disabled={updatingSelectedTasks}
          onClick={() => setSelectedTaskIds((current) => isSelected ? current.filter((id) => id !== task._id) : [...current, task._id])}
        >{isSelected && <Check size={12} />}</button>
        : <span className={`list-check status-check status-${task.status}`} aria-label={task.status === "done" ? "Complete" : "Incomplete"}>{task.status === "done" && <Check size={12} />}</span>}
      <button className={`list-task-name ${task.status === "done" ? "completed" : ""}`} onClick={() => onOpenTask(task._id)}><span>{isSubtask ? "↳" : `#${task._id.slice(-4)}`}</span>{task.name}{task.tags[0] && !columns.includes("Tags") && <small>{task.tags[0]}</small>}</button>
      {columns.map((column) => <div className="list-cell" key={column}>
        {column === "Assignee" ? renderAssigneeCell(task)
          : column === "Start date" ? renderDateCell(task, "startDate")
            : column === "Due date" ? renderDateCell(task, "dueDate")
              : column === "Priority" ? renderPriorityCell(task)
                : <span className="list-tags">{task.tags.length ? task.tags.map((tag) => <small key={tag}>{tag}</small>) : "—"}</span>}
      </div>)}
      <button className="row-more" aria-label={`Open ${task.name}`} onClick={() => onOpenTask(task._id)}><MoreHorizontal size={16} /></button>
    </div>;
  }

  return (
    <div className="list-panel">
      <div className="list-view-controls">
        <div className="list-group-control"><Layers3 size={14} /><span>Group:</span>
          <Dropdown ariaLabel="Group tasks by" className="list-group-dropdown" value={groupBy} onChange={onGroupByChange} options={[{ value: "status", label: "Status" }, { value: "none", label: "None" }]} />
        </div>
        <button className={`list-control-button ${showSubtasks ? "selected" : ""}`} aria-pressed={showSubtasks} onClick={() => onShowSubtasksChange(!showSubtasks)}>Subtasks</button>
        <button className={`list-control-button ${showClosed ? "selected" : ""}`} aria-pressed={showClosed} onClick={() => onShowClosedChange(!showClosed)}>Closed</button>
        <div className="list-customize">
          <button className="list-control-button" aria-expanded={customizeOpen} onClick={() => setCustomizeOpen(!customizeOpen)}><Settings size={14} /> Customize</button>
          {customizeOpen && <div className="list-customize-menu" role="group" aria-label="Customize list columns">
            <strong>Show columns</strong>
            {(["Assignee", "Start date", "Due date", "Priority", "Tags"] as ListColumn[]).map((column) => (
              <label key={column}><input type="checkbox" checked={columns.includes(column)} onChange={(event) => onColumnsChange(event.target.checked ? [...columns, column] : columns.filter((item) => item !== column))} />{column}</label>
            ))}
          </div>}
        </div>
        {canCreateTasks && <button className="list-add-button" onClick={() => onCreateFullTask()}><Plus size={14} /> Add task</button>}
      </div>

      {groups.map((group) => {
        const groupKey = group.status;
        const collapsed = collapsedGroups.has(groupKey);
        return (
          <section className="list-group" key={groupKey}>
            {groupBy === "status" && <button className="list-group-heading" aria-expanded={!collapsed} onClick={() => setCollapsedGroups((current) => {
              const next = new Set(current);
              if (next.has(groupKey)) next.delete(groupKey);
              else next.add(groupKey);
              return next;
            })}><ChevronDown size={14} className={collapsed ? "collapsed" : ""} /><span className={`status-dot status-dot-${group.status}`} /><strong>{statusNames[group.status as Status]}</strong><small>{group.items.length} {group.items.length === 1 ? "task" : "tasks"}</small></button>}
            {!collapsed && <div className="list-table">
              <div className="list-table-head" style={{ gridTemplateColumns }}><span /><span>Name</span>{columns.map((column) => <span key={column}>{column}</span>)}{canCreateTasks ? <button aria-label="Add task" title="Add task" onClick={() => onCreateFullTask(group.status === "all" ? "todo" : group.status)}><Plus size={14} /></button> : <span />}
              </div>
              {group.items.map(renderTaskRow)}
              {canCreateTasks && groupBy === "status" && <button className="list-add-row" onClick={() => onCreateFullTask(group.status as Status)}><Plus size={13} /> Add task</button>}
            </div>}
          </section>
        );
      })}
      {!tasks.length && <EmptyState title="No tasks here yet" detail="Add a task to get started." />}
      {canMoveTasks && selectedTaskIds.length > 0 && (
        <div className="bulk-selection-bar" role="region" aria-label="Selected task actions" aria-live="polite">
          <span className="bulk-selection-count"><strong>{selectedTaskIds.length}</strong> {selectedTaskIds.length === 1 ? "task" : "tasks"} selected</span>
          <Dropdown
            ariaLabel="Change status of selected tasks"
            className="bulk-status-dropdown"
            disabled={updatingSelectedTasks}
            value=""
            onChange={(value) => {
              if (statuses.includes(value as Status)) void applySelectedStatus(value as Status);
            }}
            options={[{ value: "", label: "Change status" }, ...statuses.map((status) => ({ value: status, label: statusNames[status] }))]}
          />
          <button type="button" className="bulk-selection-clear" disabled={updatingSelectedTasks} onClick={() => setSelectedTaskIds([])}>
            <X size={15} /> Clear
          </button>
        </div>
      )}
    </div>
  );
}

function CalendarView({ tasks, members, userId, canEditDetails, onUpdateTask, month, onMonthChange, onOpenTask }: { tasks: Task[]; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>; month: Date; onMonthChange: (date: Date) => void; onOpenTask: (id: string) => void }) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const offset = new Date(year, monthIndex, 1).getDay();
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Array.from({ length: Math.ceil((offset + dayCount) / 7) * 7 }, (_, index) => {
    const day = index - offset + 1;
    return day > 0 && day <= dayCount ? day : null;
  });
  const dateTasks = (day: number) => {
    const date = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return tasks.filter((task) => task.dueDate?.slice(0, 10) === date);
  };
  return (
    <div className="calendar-panel">
      <header className="calendar-heading"><div><strong>{month.toLocaleDateString([], { month: "long", year: "numeric" })}</strong><span>{tasks.filter((task) => task.dueDate).length} {tasks.filter((task) => task.dueDate).length === 1 ? "task" : "tasks"} with due dates</span></div><div><button onClick={() => onMonthChange(new Date(year, monthIndex - 1, 1))} aria-label="Previous month"><ChevronLeft size={17} /></button><button onClick={() => onMonthChange(new Date())}>Today</button><button onClick={() => onMonthChange(new Date(year, monthIndex + 1, 1))} aria-label="Next month"><ChevronRight size={17} /></button></div></header>
      <div className="calendar-grid">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <div className="calendar-day-name" key={day}>{day}</div>)}{cells.map((day, index) => <div className={`calendar-cell ${day === new Date().getDate() && monthIndex === new Date().getMonth() ? "today" : ""}`} key={`${day}-${index}`}><span>{day || ""}</span>{day && dateTasks(day).map((task) => <div className={`calendar-task-item status-${task.status}`} key={task._id}>
        <button className={`calendar-task status-${task.status}`} onClick={() => onOpenTask(task._id)}>{task.name}</button>
        <TaskQuickActions task={task} members={members} userId={userId} canEditDetails={canEditDetails} onUpdateTask={onUpdateTask} />
      </div>)}</div>)}</div>
    </div>
  );
}

function OverviewView({ project, tasks, members, userId, canEditDetails, onUpdateTask, canCreateTask, onOpenTask, onCreateTask }: { project: Project; tasks: Task[]; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>; canCreateTask: boolean; onOpenTask: (id: string) => void; onCreateTask: () => void }) {
  const topLevelTasks = tasks.filter((task) => !task.parentTask);
  const active = topLevelTasks.filter((task) => !task.archived && task.status !== "done");
  const completed = topLevelTasks.filter((task) => !task.archived && task.status === "done");
  const today = localDateKey(new Date());
  const overdue = active.filter((task) => task.dueDate && task.dueDate.slice(0, 10) < today);
  return   <section className="overview-view">
    <p className="workspace-eyebrow">YOUR WORKSPACE <ChevronRight size={12} /> OVERVIEW</p><div className="overview-heading"><div><h1>Good work starts here.</h1><p>Here’s what’s happening across {project.name}.</p></div>{canCreateTask && <button className="create-task-button" onClick={onCreateTask}><Plus size={16} /> Create task</button>}</div>
    <div className="overview-stats"><StatCard label="Open tasks" value={active.length} icon={<Layers3 size={17} />} /><StatCard label="Completed" value={completed.length} icon={<Check size={17} />} /><StatCard label="Overdue" value={overdue.length} icon={<CalendarDays size={17} />} /><StatCard label="In review" value={tasks.filter((task) => task.status === "review").length} icon={<Activity size={17} />} /></div>
    <section className="overview-section"><header><div><h2>Needs your attention</h2><p>Tasks that are active or past their due date.</p></div><span>{active.length} open</span></header>{active.slice(0, 6).map((task) => <div className="overview-task-row" key={task._id}><button className="overview-task-link" onClick={() => onOpenTask(task._id)}><span className={`status-dot status-dot-${task.status}`} /><strong>{task.name}</strong><ChevronRight size={15} /></button><TaskQuickActions task={task} members={members} userId={userId} canEditDetails={canEditDetails} onUpdateTask={onUpdateTask} /></div>)}{!active.length && <EmptyState title="You’re all caught up" detail="Create a task when you're ready to plan what's next." />}</section>
  </section>;
}

function InboxView({ tasks, members, userId, canEditDetails, onUpdateTask, onOpenTask }: { tasks: Task[]; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>; onOpenTask: (id: string) => void }) {
  const recent = [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return <section className="message-view"><header><h2>Inbox</h2><p>Recent conversations and task updates.</p></header>{recent.map((task) => <article className="inbox-task" key={task._id}><span className="inbox-icon"><MessageSquareText size={17} /></span><button className="inbox-task-main" onClick={() => onOpenTask(task._id)}><strong>{task.name}</strong><small>{task.comments.at(-1)?.text || "A task you’re following has an update."}</small><em>{new Date(task.updatedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</em></button><TaskQuickActions task={task} members={members} userId={userId} canEditDetails={canEditDetails} onUpdateTask={onUpdateTask} /></article>)}{!recent.length && <EmptyState title="Your inbox is clear" detail="Updates on tasks you’re assigned to will show up here." />}</section>;
}

function MyTasksView({ tasks, members, userId, canEditDetails, onUpdateTask, onOpenTask }: { tasks: Task[]; members: WorkspaceMember[]; userId: string; canEditDetails: boolean; onUpdateTask: (task: Task, patch: Partial<Task>) => Promise<void>; onOpenTask: (id: string) => void }) {
  return <section className="message-view"><header><h2>My Tasks</h2><p>Tasks assigned to you in this project.</p></header>{tasks.map((task) => <article className="inbox-task" key={task._id}><span className={`status-dot status-dot-${task.status}`} /><button className="inbox-task-main" onClick={() => onOpenTask(task._id)}><strong>{task.name}</strong><small>{statusNames[task.status]} · {priorityNames[task.priority]}</small><em>{task.dueDate ? `Due ${formatDate(task.dueDate)}` : task.listName}</em></button><TaskQuickActions task={task} members={members} userId={userId} canEditDetails={canEditDetails} onUpdateTask={onUpdateTask} /></article>)}{!tasks.length && <EmptyState title="No tasks assigned to you" detail="Assign yourself a task to see it here." />}</section>;
}

function StatCard({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <article className="overview-stat"><span>{icon}</span><small>{label}</small><strong>{value}</strong></article>;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><span><Sparkles size={18} /></span><strong>{title}</strong><p>{detail}</p></div>;
}

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString([], { month: "short", day: "numeric" });
}

function localDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
