import { useEffect, useState, type FormEvent } from "react";
import {
  Activity,
  Archive,
  ArrowUpRight,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Flag,
  Link2,
  List,
  MessageCircle,
  Plus,
  Repeat2,
  Send,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { api } from "./api";
import Dropdown from "./Dropdown";
import type { Project, Task, User, WorkspaceMember } from "./types";

type Props = {
  task: Task;
  tasks: Task[];
  user: User;
  role: WorkspaceMember["role"];
  project: Project;
  onClose: () => void;
  onUpdated: (task: Task) => void;
  onRefreshTasks: (tasks: Task[]) => void;
  onDeleted: (taskId: string) => void;
  onError: (message: string) => void;
};

const statusNames: Record<Task["status"], string> = {
  todo: "To do",
  in_progress: "In progress",
  review: "Review",
  done: "Done",
};

const priorityNames: Record<Task["priority"], string> = {
  none: "No priority",
  low: "Low",
  normal: "Normal",
  high: "High",
  urgent: "Urgent",
};

export default function TaskDetail({ task, tasks, user, role, project, onClose, onUpdated, onRefreshTasks, onDeleted, onError }: Props) {
  const [draft, setDraft] = useState({
    name: task.name,
    status: task.status,
    listName: task.listName,
    sprint: task.sprint,
    priority: task.priority,
    recurrence: task.recurrence,
    startDate: task.startDate?.slice(0, 10) || "",
    dueDate: task.dueDate?.slice(0, 10) || "",
    tagsText: task.tags.join(", "),
    description: task.description,
  });
  const [comment, setComment] = useState("");
  const [subtaskName, setSubtaskName] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [openSection, setOpenSection] = useState({ subtasks: true, dependencies: true });

  useEffect(() => {
    setDraft({
      name: task.name,
      status: task.status,
      listName: task.listName,
      sprint: task.sprint,
      priority: task.priority,
      recurrence: task.recurrence,
      startDate: task.startDate?.slice(0, 10) || "",
      dueDate: task.dueDate?.slice(0, 10) || "",
      tagsText: task.tags.join(", "),
      description: task.description,
    });
  }, [task]);

  useEffect(() => {
    let active = true;
    api.workspaceMembers(task.workspace)
      .then((result) => { if (active) setMembers(result); })
      .catch((reason) => { if (active) onError(reason instanceof Error ? reason.message : "Could not load workspace members."); });
    return () => { active = false; };
  }, [task.workspace, onError]);

  const subtasks = tasks.filter((candidate) => candidate.parentTask === task._id);
  const availableDependencies = tasks.filter((candidate) => !candidate.parentTask && candidate._id !== task._id);
  const isAdmin = role === "admin";
  const canMoveTasks = role === "admin" || role === "member";
  const canCreateTasks = canMoveTasks;

  async function save(event?: FormEvent) {
    event?.preventDefault();
    if (!canMoveTasks) return;
    setSaving(true);
    try {
      const updated = await api.updateTask(task._id, isAdmin ? {
        name: draft.name.trim(),
        status: draft.status,
        listName: draft.listName,
        sprint: draft.sprint,
        priority: draft.priority,
        recurrence: draft.recurrence,
        startDate: draft.startDate || null,
        dueDate: draft.dueDate || null,
        tags: draft.tagsText.split(",").map((tag) => tag.trim()).filter(Boolean),
        description: draft.description,
      } : {
        status: draft.status,
        listName: draft.listName,
        sprint: draft.sprint,
      });
      onUpdated(updated);
      if (updated.status === "done" && updated.recurrence !== "none") {
        onRefreshTasks(await api.tasks(updated.project));
      }
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not save this task.");
    } finally {
      setSaving(false);
    }
  }

  async function postComment(event: FormEvent) {
    event.preventDefault();
    if (!isAdmin) return;
    const text = comment.trim();
    if (!text) return;
    try {
      onUpdated(await api.addComment(task._id, text));
      setComment("");
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not add comment.");
    }
  }

  async function addSubtask(event: FormEvent) {
    event.preventDefault();
    if (!canCreateTasks) return;
    const name = subtaskName.trim();
    if (!name) return;
    try {
      onUpdated(await api.addSubtask(task._id, name));
      setSubtaskName("");
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not add subtask.");
    }
  }

  async function toggleDependency(id: string) {
    if (!isAdmin) return;
    const selected = task.dependencies.includes(id);
    const next = selected ? task.dependencies.filter((item) => item !== id) : [...task.dependencies, id];
    try {
      onUpdated(await api.setDependencies(task._id, next));
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not update dependencies.");
    }
  }

  async function archiveTask() {
    if (!isAdmin) return;
    try {
      onUpdated(await api.updateTask(task._id, { archived: !task.archived }));
      onClose();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not update task.");
    }
  }

  async function confirmDelete() {
    if (!canMoveTasks) return;
    setDeleting(true);
    try {
      await api.deleteTask(task._id);
      onDeleted(task._id);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not delete task.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="task-detail-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="task-detail-panel" role="dialog" aria-modal="true" aria-label="Task details">
        <header className="task-detail-topbar">
          <div className="task-breadcrumb"><button onClick={onClose}><ArrowUpRight size={14} /> {task.listName}</button><span>/</span><strong>#{task._id.slice(-5)}</strong></div>
          <div className="task-detail-actions">
            {isAdmin && <button title={task.archived ? "Restore task" : "Archive task"} onClick={archiveTask}><Archive size={16} /></button>}
            {canMoveTasks && <button className="task-delete-action" onClick={() => setConfirmDeleteOpen(true)}><Trash2 size={16} /> Delete task</button>}
            <button title="Close details" onClick={onClose}><X size={18} /></button>
          </div>
        </header>

        <div className="task-detail-layout">
          <div className="task-editor">
            <form onSubmit={save}>
              <div className="task-title-row"><span className="task-detail-check"><Check size={14} /></span><input aria-label="Task name" className="task-title-input" value={draft.name} readOnly={!isAdmin} onChange={(event) => setDraft({ ...draft, name: event.target.value })} maxLength={200} required /></div>

              <div className="task-properties">
                <div className="task-property"><span><CircleHelp size={15} /> Status</span><Dropdown ariaLabel="Task status" className={`task-property-dropdown status-select status-${draft.status}`} disabled={!canMoveTasks} value={draft.status} onChange={(value) => setDraft({ ...draft, status: value as Task["status"] })} options={Object.entries(statusNames).map(([value, label]) => ({ value, label }))} /></div>
                <div className="task-property"><span><List size={15} /> List</span><Dropdown ariaLabel="Task list" className="task-property-dropdown" disabled={!canMoveTasks} value={draft.listName} onChange={(value) => setDraft({ ...draft, listName: value })} options={project.lists.map((list) => ({ value: list, label: list }))} /></div>
                <div className="task-property"><span><Activity size={15} /> Sprint</span><Dropdown ariaLabel="Task sprint" className="task-property-dropdown" disabled={!canMoveTasks} value={draft.sprint} onChange={(value) => setDraft({ ...draft, sprint: value })} options={[{ value: "", label: "No sprint" }, ...project.sprints.map((sprint) => ({ value: sprint, label: sprint }))]} /></div>
                <div className="task-property"><span><UserRound size={15} /> Assignee</span><Dropdown ariaLabel="Assign task to a workspace member" className="task-property-dropdown" value={task.assignee || ""} onChange={async (value) => {
                  try { onUpdated(await api.updateTask(task._id, { assignee: value || null })); } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not update assignee."); }
                }} disabled={!isAdmin} options={[{ value: "", label: "Unassigned" }, ...members.map((member) => ({ value: member.id, label: `${member.name}${member.id === user.id ? " (you)" : ""}` }))]} /></div>
                <div className="task-property"><span><CalendarDays size={15} /> Start date</span><input aria-label="Start date" type="date" disabled={!isAdmin} value={draft.startDate} onChange={(event) => setDraft({ ...draft, startDate: event.target.value })} /></div>
                <div className="task-property"><span><CalendarDays size={15} /> Due date</span><input aria-label="Due date" type="date" disabled={!isAdmin} value={draft.dueDate} onChange={(event) => setDraft({ ...draft, dueDate: event.target.value })} /></div>
                <div className="task-property"><span><Flag size={15} /> Priority</span><Dropdown ariaLabel="Task priority" className={`task-property-dropdown priority-select priority-${draft.priority}`} disabled={!isAdmin} value={draft.priority} onChange={(value) => setDraft({ ...draft, priority: value as Task["priority"] })} options={Object.entries(priorityNames).map(([value, label]) => ({ value, label }))} /></div>
                <div className="task-property"><span><Repeat2 size={15} /> Repeat</span><Dropdown ariaLabel="Task recurrence" className="task-property-dropdown" disabled={!isAdmin} value={draft.recurrence} onChange={(value) => setDraft({ ...draft, recurrence: value as Task["recurrence"] })} options={[{ value: "none", label: "Does not repeat" }, { value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }, { value: "monthly", label: "Monthly" }]} /></div>
                <div className="task-property"><span><Link2 size={15} /> Tags</span><input disabled={!isAdmin} aria-label="Comma-separated tags" className="tag-input" value={draft.tagsText} onChange={(event) => setDraft({ ...draft, tagsText: event.target.value })} placeholder="Add tags, separated by commas" /></div>
              </div>

              <div className="task-description">
                <div className="section-title"><strong>Description</strong><span>Write a little context for your team.</span></div>
                <textarea value={draft.description} readOnly={!isAdmin} onChange={(event) => setDraft({ ...draft, description: event.target.value })} maxLength={10000} placeholder="Add details, notes, or links…" />
              </div>
              {task.attachments?.length > 0 && <div className="task-detail-images" aria-label="Task images">{task.attachments.map((attachment) => (
                <a key={attachment._id} href={`/api/tasks/${task._id}/attachments/${attachment._id}`} target="_blank" rel="noreferrer" title={attachment.name}>
                  <img src={`/api/tasks/${task._id}/attachments/${attachment._id}`} alt={attachment.name} loading="lazy" />
                  <span>{attachment.name}</span>
                </a>
              ))}</div>}
              <div className="task-save-row"><span>Last updated {new Date(task.updatedAt).toLocaleDateString()}</span>{canMoveTasks && <button className="small-primary" disabled={saving}>{saving ? "Saving…" : isAdmin ? "Save changes" : "Save task move"}</button>}</div>
            </form>

            <section className="task-section">
              <button className="task-section-heading" onClick={() => setOpenSection({ ...openSection, subtasks: !openSection.subtasks })}><span><ChevronDown size={15} className={!openSection.subtasks ? "collapsed" : ""} /> <strong>Subtasks</strong> <em>{subtasks.length}</em></span><small>Break this work into smaller tasks.</small></button>
              {openSection.subtasks && (
                <div className="subtask-list">
                  {subtasks.map((item) => <div className="subtask-item" key={item._id}><span className={`mini-status-dot status-dot-${item.status}`} /><span>{item.name}</span>{canMoveTasks && <button onClick={async () => {
                    try { onUpdated(await api.updateTask(item._id, { status: item.status === "done" ? "todo" : "done" })); } catch (reason) { onError(reason instanceof Error ? reason.message : "Could not update subtask."); }
                  }}>{item.status === "done" ? "Reopen" : "Complete"}</button>}</div>)}
                  {canCreateTasks && <form className="add-subtask-form" onSubmit={addSubtask}><Plus size={15} /><input value={subtaskName} onChange={(event) => setSubtaskName(event.target.value)} placeholder="Add a subtask" aria-label="New subtask name" /><button disabled={!subtaskName.trim()}><Plus size={15} /></button></form>}
                </div>
              )}
            </section>

            <section className="task-section dependency-section">
              <button className="task-section-heading" onClick={() => setOpenSection({ ...openSection, dependencies: !openSection.dependencies })}><span><ChevronDown size={15} className={!openSection.dependencies ? "collapsed" : ""} /> <strong>Dependencies</strong> <em>{task.dependencies.length}</em></span><small>Link tasks that block or depend on this one.</small></button>
              {openSection.dependencies && (
                <div className="dependency-list">
                  {availableDependencies.length ? availableDependencies.map((item) => (
                    <label key={item._id}><input type="checkbox" checked={task.dependencies.includes(item._id)} disabled={!isAdmin} onChange={() => { if (isAdmin) void toggleDependency(item._id); }} /><span>{item.name}</span></label>
                  )) : <p>No other tasks in this project yet.</p>}
                </div>
              )}
            </section>
          </div>

          <aside className="task-activity">
            <div className="activity-heading"><strong>Activity</strong></div>
            <div className="activity-feed">
              {task.comments.length ? [...task.comments].reverse().map((item) => (
                <article className="comment-item" key={item._id}>
                  <div className="comment-avatar">{item.name[0]}</div>
                  <div><div className="comment-byline"><strong>{item.name}</strong><time>{new Date(item.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time></div><p>{item.text}</p></div>
                </article>
              )) : <div className="empty-activity"><MessageCircle size={20} /><span>No activity yet.</span><small>Comments and updates will appear here.</small></div>}
            </div>
            {isAdmin && <form className="comment-box" onSubmit={postComment}>
              <textarea aria-label="Write a comment" value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Add a comment… Type '/' for commands" maxLength={2000} />
              <div><span><span className="comment-avatar small">{user.name[0]}</span></span><button disabled={!comment.trim()} aria-label="Post comment"><MessageCircle size={14} /> Comment <Send size={14} /></button></div>
            </form>}
            <div className="task-activity-foot">#{task._id.slice(-5)} · Created {new Date(task.createdAt).toLocaleDateString()}</div>
          </aside>
        </div>
      </section>
      {confirmDeleteOpen && <div className="modal-backdrop task-delete-backdrop" onMouseDown={(event) => {
        if (event.target === event.currentTarget && !deleting) setConfirmDeleteOpen(false);
      }}>
        <section className="workspace-modal task-delete-confirm" role="alertdialog" aria-modal="true" aria-labelledby="delete-task-title" aria-describedby="delete-task-description">
          <header><div><span className="modal-icon"><Trash2 size={18} /></span><div><h2 id="delete-task-title">Delete task?</h2><p id="delete-task-description">Delete “{task.name}” and its subtasks? This action cannot be undone.</p></div></div></header>
          <footer><button className="modal-cancel" disabled={deleting} onClick={() => setConfirmDeleteOpen(false)}>Cancel</button><button className="task-delete-confirm-button" disabled={deleting} onClick={() => void confirmDelete()}>{deleting ? "Deleting…" : "Delete"}</button></footer>
        </section>
      </div>}
    </div>
  );
}
