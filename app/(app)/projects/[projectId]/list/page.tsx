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
  ChevronRight,
  MoreHorizontal,
  User,
  Tag,
  Flag,
  Calendar,
} from "lucide-react";
import { TaskDetailModal, TaskItem } from "@/components/tasks/TaskDetailModal";
import { getPriority, PRIORITIES } from "@/lib/priority";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const GROUPS = [
  { id: "todo", name: "TODO", color: "#94a3b8" },
  { id: "in-progress", name: "IN PROGRESS", color: "#3b82f6" },
  { id: "review", name: "REVIEW", color: "#a855f7" },
  { id: "done", name: "DONE", color: "#10b981" },
];

export default function ProjectListPage() {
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
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [addingToStatus, setAddingToStatus] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  async function handleCreateTask(statusId: string) {
    if (!newTaskTitle.trim()) return;
    await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTaskTitle.trim(),
        projectId,
        status: statusId,
        tags: ["demo"],
      }),
    });
    setNewTaskTitle("");
    setAddingToStatus(null);
    mutate();
  }

  async function handleUpdateTask(taskId: string, updates: Partial<TaskItem>) {
    await fetch("/api/tasks", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: taskId, ...updates }),
    });
    mutate();
  }

  const filteredTasks = tasks.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.tags && t.tags.some((tag) => tag.toLowerCase().includes(searchQuery.toLowerCase()))) ||
      (t.assigneeName && t.assigneeName.toLowerCase().includes(searchQuery.toLowerCase()));

    const prioObj = getPriority(t.priority);
    const matchesPriority =
      priorityFilter === "all" || prioObj.id === priorityFilter;

    return matchesSearch && matchesPriority;
  });

  return (
    <div
      className="h-full flex flex-col p-4 sm:p-6 overflow-hidden transition-colors duration-200"
      style={{
        backgroundColor: "var(--bg-app)",
        color: "var(--text-primary)",
      }}
    >
      {/* Top View Switcher Tabs */}
      <div
        className="flex items-center justify-between pb-3 mb-4"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        <div className="flex items-center gap-2">
          <Link href={`/projects/${projectId}/board`} className="view-tab">
            <LayoutGrid size={15} />
            Board
          </Link>
          <Link href={`/projects/${projectId}/list`} className="view-tab active">
            <ListIcon size={15} />
            List
          </Link>
          <Link href={`/projects/${projectId}/calendar`} className="view-tab">
            <CalendarIcon size={15} />
            Calendar
          </Link>
        </div>
      </div>

      {/* Toolbar / Action Bar (Matching Image 5) */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 mb-6 p-3 rounded-xl border transition-colors"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-color)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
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

          {/* Filters */}
          <button className="btn-clickup-outline text-xs py-1.5 px-3">
            Status <ChevronDown size={13} style={{ color: "var(--text-muted)" }} />
          </button>
          {/* Priority Select Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="clickup-input text-xs outline-none cursor-pointer"
          >
            <option value="all">All Priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.icon} {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2.5">
          <button className="btn-clickup-outline text-xs py-1.5 px-3 border-[#2c3246] text-[#94a3b8]">
            Sort: None
          </button>
          <button className="btn-clickup-outline text-xs py-1.5 px-3 border-[#2c3246] text-[#94a3b8]">
            Group By: Status
          </button>
          <button
            onClick={() => setAddingToStatus("todo")}
            className="btn-clickup-green py-1.5 px-3.5 text-xs shadow-sm"
          >
            <Plus size={14} /> Create Task
          </button>
        </div>
      </div>

      {/* Grouped Status Tables (Matching Image 5) */}
      <div className="flex-1 overflow-y-auto space-y-6 pr-1">
        {GROUPS.map((group) => {
          const groupTasks = filteredTasks.filter((t) => (t.status || "todo") === group.id);

          return (
            <div key={group.id} className="bg-[#141620] border border-[#242838] rounded-xl overflow-hidden shadow-sm">
              {/* Group Header */}
              <div className="flex items-center justify-between px-4 py-3 bg-[#181b28] border-b border-[#242838]">
                <div className="flex items-center gap-2.5">
                  <ChevronDown size={15} className="text-[#94a3b8]" />
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                  <span className="text-xs font-bold tracking-wider uppercase text-white">{group.name}</span>
                  <span
                    className="text-[11px] font-medium px-2 py-0.5 rounded-full text-white/80"
                    style={{ backgroundColor: `${group.color}33` }}
                  >
                    {groupTasks.length} {groupTasks.length === 1 ? "task" : "tasks"}
                  </span>
                </div>
              </div>

              {/* Table */}
              <table className="clickup-table">
                <thead>
                  <tr className="bg-[#12141d]">
                    <th className="w-10 text-center"></th>
                    <th>NAME</th>
                    <th>ASSIGNEE</th>
                    <th>DUE DATE</th>
                    <th>PRIORITY</th>
                    <th className="w-16 text-right">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {groupTasks.map((task) => {
                    const prioObj = getPriority(task.priority);

                    return (
                      <tr
                        key={task._id}
                        onClick={() => setSelectedTask(task)}
                        className="cursor-pointer hover:bg-[#1f2333] transition-colors"
                      >
                        <td className="text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={task.status === "done"}
                            onChange={(e) => {
                              handleUpdateTask(task._id, { status: e.target.checked ? "done" : "todo" });
                            }}
                            className="w-4 h-4 rounded border-[#343b52] accent-[#10b981] bg-[#1a1d2b] cursor-pointer"
                          />
                        </td>
                        <td className="font-medium text-white flex items-center gap-2 py-3.5">
                          <span className="text-sm">{task.title}</span>
                          {task.tags?.map((t) => (
                            <span
                              key={t}
                              className="bg-[#262b3c] text-[#cbd5e1] border border-[#38405c] text-[10px] px-2 py-0.5 rounded-full font-normal"
                            >
                              {t}
                            </span>
                          ))}
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5 text-xs text-[#cbd5e1]">
                            <span className="w-5 h-5 rounded-full bg-[#10b981] text-black text-[9px] font-bold flex items-center justify-center">
                              JB
                            </span>
                            <span>{task.assigneeName || "Jenish Bhadani"}</span>
                          </div>
                        </td>
                        <td className="text-xs text-[#94a3b8]">
                          {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : "-"}
                        </td>
                        <td>
                          <span
                            className="text-xs px-2 py-1 rounded-lg border inline-flex items-center gap-1.5 font-medium"
                            style={{
                              backgroundColor: `${prioObj.color}15`,
                              borderColor: `${prioObj.color}40`,
                              color: prioObj.color,
                            }}
                          >
                            <span>{prioObj.icon}</span>
                            <span>{prioObj.name}</span>
                          </span>
                        </td>
                        <td className="text-right" onClick={(e) => e.stopPropagation()}>
                          <button className="p-1 hover:text-white text-[#94a3b8] rounded hover:bg-[#2c3246]">
                            <MoreHorizontal size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {/* Inline Add Task Row */}
                  {addingToStatus === group.id ? (
                    <tr className="bg-[#181b28]">
                      <td></td>
                      <td colSpan={5} className="py-2">
                        <div className="flex items-center gap-2">
                          <input
                            autoFocus
                            type="text"
                            value={newTaskTitle}
                            onChange={(e) => setNewTaskTitle(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleCreateTask(group.id)}
                            placeholder="Task name... (press Enter to save)"
                            className="flex-1 bg-[#1a1d2b] border border-[#10b981] text-xs text-white px-3 py-1.5 rounded-lg outline-none"
                          />
                          <button
                            onClick={() => handleCreateTask(group.id)}
                            className="btn-clickup-green py-1 px-3 text-xs"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => { setAddingToStatus(null); setNewTaskTitle(""); }}
                            className="text-xs text-[#94a3b8] hover:text-white px-2 py-1"
                          >
                            Cancel
                          </button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td></td>
                      <td colSpan={5} className="py-2.5">
                        <button
                          onClick={() => setAddingToStatus(group.id)}
                          className="flex items-center gap-1.5 text-xs text-[#94a3b8] hover:text-white transition-colors"
                        >
                          <Plus size={13} />
                          Add Task
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          projectName={project?.name || "Project"}
          onClose={() => setSelectedTask(null)}
          onUpdate={handleUpdateTask}
        />
      )}
    </div>
  );
}
