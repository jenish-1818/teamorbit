"use client";

import { useState } from "react";
import useSWR from "swr";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  LayoutGrid,
  List as ListIcon,
  Calendar as CalendarIcon,
  Search,
  Plus,
  ChevronDown,
  Settings2,
} from "lucide-react";
import { KanbanBoard } from "@/components/tasks/KanbanBoard";
import { TaskDetailModal, TaskItem } from "@/components/tasks/TaskDetailModal";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const DEFAULT_STATUSES = [
  { id: "todo", name: "TODO", color: "#94a3b8" },
  { id: "in-progress", name: "IN PROGRESS", color: "#3b82f6" },
  { id: "review", name: "REVIEW", color: "#a855f7" },
  { id: "done", name: "DONE", color: "#10b981" },
];

export default function BoardPage() {
  const params = useParams();
  const projectId = params.projectId as string;

  const { data: tasks = [], mutate } = useSWR<TaskItem[]>(
    projectId ? `/api/tasks?projectId=${projectId}` : null,
    fetcher
  );

  const { data: project } = useSWR(
    projectId ? `/api/projects/${projectId}` : null,
    fetcher
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);

  const statuses = project?.statuses || DEFAULT_STATUSES;

  async function handleTaskUpdate(taskId: string, updates: Partial<TaskItem>) {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: taskId, ...updates }),
    });
    mutate();
  }

  async function handleTaskCreate(title: string, status: string) {
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, projectId, status, tags: ["demo"] }),
    });
    mutate();
  }

  const filteredTasks = tasks.filter((t) =>
    t.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div
      className="h-full flex flex-col p-4 sm:p-6 overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
    >
      {/* Top View Switcher Tabs (Matching Image 4) */}
      <div
        className="flex items-center justify-between pb-3 mb-4"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        <div className="flex items-center gap-2">
          <Link href={`/projects/${projectId}/board`} className="view-tab active">
            <LayoutGrid size={15} />
            Board
          </Link>
          <Link href={`/projects/${projectId}/list`} className="view-tab">
            <ListIcon size={15} />
            List
          </Link>
          <Link href={`/projects/${projectId}/calendar`} className="view-tab">
            <CalendarIcon size={15} />
            Calendar
          </Link>
        </div>
      </div>

      {/* Action Bar (Matching Image 4) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 mb-6 p-3 rounded-xl border transition-colors"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-color)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-2.5" style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="clickup-input pl-9 w-48 text-xs"
            />
          </div>

          <button className="btn-clickup-outline text-xs py-1.5 px-3">
            Status <ChevronDown size={13} style={{ color: "var(--text-muted)" }} />
          </button>
          <button className="btn-clickup-outline text-xs py-1.5 px-3">
            Priority <ChevronDown size={13} style={{ color: "var(--text-muted)" }} />
          </button>
          <button className="btn-clickup-outline text-xs py-1.5 px-3">
            Assignee <ChevronDown size={13} style={{ color: "var(--text-muted)" }} />
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button className="btn-clickup-outline text-xs py-1.5 px-3" style={{ color: "var(--text-muted)" }}>
            Sort: None
          </button>
          <button
            onClick={() => handleTaskCreate("New Task", "todo")}
            className="btn-clickup-green py-1.5 px-3.5 text-xs shadow-sm"
          >
            <Plus size={14} /> Create Task
          </button>
          <button className="btn-clickup-outline text-xs py-1.5 px-3 border-[#2c3246] text-[#cbd5e1]">
            + Add group
          </button>
        </div>
      </div>

      {/* Board */}
      <div className="flex-1 overflow-hidden">
        <KanbanBoard
          tasks={filteredTasks}
          statuses={statuses}
          projectId={projectId}
          onTaskUpdate={handleTaskUpdate}
          onTaskCreate={handleTaskCreate}
          onTaskClick={(task) => setSelectedTask(task as TaskItem)}
        />
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          projectName={project?.name || "Project"}
          onClose={() => setSelectedTask(null)}
          onUpdate={handleTaskUpdate}
        />
      )}
    </div>
  );
}
