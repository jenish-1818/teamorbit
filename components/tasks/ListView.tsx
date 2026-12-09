"use client";

import { useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  CheckCircle2,
  Calendar,
  Tag,
  Hash,
  User,
  Flag,
  Check,
  Minus,
  Pencil,
  X,
  Search,
  Clock,
} from "lucide-react";
import { getPriority, PRIORITIES } from "@/lib/priority";
import { format } from "date-fns";
import type { TaskItem } from "./TaskDetailModal";
import { TaskSelectionActionBar } from "./TaskSelectionActionBar";
import {
  updateTaskAction,
  bulkUpdateTasksAction,
  bulkDeleteTasksAction,
  bulkDuplicateTasksAction,
} from "@/actions/task";

interface ListViewProps {
  tasks: TaskItem[];
  workspaceId?: string;
  spaceId?: string;
  onSelectTask: (task: TaskItem) => void;
  onCreateTask: (status: string, title: string) => Promise<void>;
  onToggleComplete: (taskId: string, currentStatus: string) => Promise<void>;
  onUpdateTask?: (taskId: string, updates: Record<string, unknown>) => Promise<void>;
  onBulkUpdate?: (taskIds: string[], updates: Record<string, unknown>) => Promise<void>;
  onBulkDelete?: (taskIds: string[]) => Promise<void>;
  onBulkDuplicate?: (taskIds: string[]) => Promise<void>;
  members?: Array<{ id?: string; userId?: string; name?: string; email?: string }>;
}

const STATUS_GROUPS = [
  { id: "todo", name: "TO DO", color: "#94a3b8" },
  { id: "in_progress", name: "IN PROGRESS", color: "#3b82f6" },
  { id: "review", name: "REVIEW", color: "#f59e0b" },
  { id: "done", name: "DONE", color: "#10b981" },
];

export function ListView({
  tasks,
  workspaceId,
  spaceId,
  onSelectTask,
  onCreateTask,
  onToggleComplete,
  onUpdateTask,
  onBulkUpdate,
  onBulkDelete,
  onBulkDuplicate,
  members = [],
}: ListViewProps) {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [newTitle, setNewTitle] = useState<Record<string, string>>({});
  const [addingForStatus, setAddingForStatus] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);

  // Task inline editing state
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");

  // Popover menus state
  const [openAssigneeTaskId, setOpenAssigneeTaskId] = useState<string | null>(null);
  const [openDueDateTaskId, setOpenDueDateTaskId] = useState<string | null>(null);
  const [openPriorityTaskId, setOpenPriorityTaskId] = useState<string | null>(null);
  const [assigneeSearch, setAssigneeSearch] = useState("");

  useEffect(() => {
    function handleClickOutside() {
      setOpenAssigneeTaskId(null);
      setOpenDueDateTaskId(null);
      setOpenPriorityTaskId(null);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleUpdateTask = async (taskId: string, updates: Record<string, unknown>) => {
    if (onUpdateTask) {
      await onUpdateTask(taskId, updates);
    } else if (onBulkUpdate) {
      await onBulkUpdate([taskId], updates);
    } else {
      await updateTaskAction(taskId, updates);
    }
  };

  const handleSaveTitle = async (taskId: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      await handleUpdateTask(taskId, { title: trimmed });
    }
    setEditingTaskId(null);
  };

  const toggleGroup = (statusId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [statusId]: !prev[statusId] }));
  };

  const handleQuickAdd = async (statusId: string) => {
    const title = newTitle[statusId]?.trim();
    if (!title) return;
    await onCreateTask(statusId, title);
    setNewTitle((prev) => ({ ...prev, [statusId]: "" }));
    setAddingForStatus(null);
  };

  // Selection handlers
  const handleToggleSelectTask = (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const allTaskIds = tasks.map((t) => t._id);
  const isAllSelected = allTaskIds.length > 0 && selectedTaskIds.length === allTaskIds.length;
  const isPartiallySelected = selectedTaskIds.length > 0 && !isAllSelected;

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedTaskIds([]);
    } else {
      setSelectedTaskIds(allTaskIds);
    }
  };

  const handleClearSelection = () => {
    setSelectedTaskIds([]);
  };

  // Bulk Actions
  const handleBulkStatus = async (statusId: string) => {
    if (selectedTaskIds.length === 0) return;
    if (onBulkUpdate) {
      await onBulkUpdate(selectedTaskIds, { statusId });
    } else {
      await bulkUpdateTasksAction(selectedTaskIds, { statusId });
    }
    setSelectedTaskIds([]);
  };

  const handleBulkAssignee = async (assigneeName: string) => {
    if (selectedTaskIds.length === 0) return;
    if (onBulkUpdate) {
      await onBulkUpdate(selectedTaskIds, { assigneeName });
    } else {
      await bulkUpdateTasksAction(selectedTaskIds, { assigneeName });
    }
    setSelectedTaskIds([]);
  };

  const handleBulkDueDate = async (dueDate: string) => {
    if (selectedTaskIds.length === 0) return;
    if (onBulkUpdate) {
      await onBulkUpdate(selectedTaskIds, { dueDate });
    } else {
      await bulkUpdateTasksAction(selectedTaskIds, { dueDate });
    }
    setSelectedTaskIds([]);
  };

  const handleBulkAddTag = async (tag: string) => {
    if (selectedTaskIds.length === 0) return;
    for (const id of selectedTaskIds) {
      const task = tasks.find((t) => t._id === id);
      const existingTags = task?.tags || [];
      if (!existingTags.includes(tag)) {
        if (onBulkUpdate) {
          await onBulkUpdate([id], { tags: [...existingTags, tag] });
        } else {
          await bulkUpdateTasksAction([id], { tags: [...existingTags, tag] });
        }
      }
    }
    setSelectedTaskIds([]);
  };

  const handleBulkDelete = async () => {
    if (selectedTaskIds.length === 0) return;
    if (onBulkDelete) {
      await onBulkDelete(selectedTaskIds);
    } else {
      await bulkDeleteTasksAction(selectedTaskIds);
    }
    setSelectedTaskIds([]);
  };

  const handleBulkDuplicate = async () => {
    if (selectedTaskIds.length === 0) return;
    if (onBulkDuplicate) {
      await onBulkDuplicate(selectedTaskIds);
    } else if (workspaceId && spaceId) {
      await bulkDuplicateTasksAction(workspaceId, spaceId, selectedTaskIds);
    }
    setSelectedTaskIds([]);
  };

  const handleCopy = () => {
    const selectedTasks = tasks.filter((t) => selectedTaskIds.includes(t._id));
    const text = selectedTasks.map((t) => `${t.title}`).join("\n");
    navigator.clipboard.writeText(text);
  };

  const filteredMembers = members.filter((m) => {
    const name = m.name || m.email || "";
    return name.toLowerCase().includes(assigneeSearch.toLowerCase());
  });

  return (
    <div className="w-full space-y-4 select-none pb-24 relative">
      {/* Table Header */}
      <div
        className="grid grid-cols-12 gap-3 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider items-center"
        style={{
          borderBottom: "1px solid var(--border-color)",
          color: "var(--text-muted)",
        }}
      >
        <div className="col-span-5 flex items-center gap-2.5">
          {/* Master Checkbox */}
          <button
            type="button"
            onClick={handleToggleSelectAll}
            className={`w-4 h-4 rounded flex items-center justify-center transition-all cursor-pointer border ${
              isAllSelected || isPartiallySelected
                ? "bg-purple-600 border-purple-600 text-white"
                : "hover:border-purple-500"
            }`}
            style={{
              borderColor:
                isAllSelected || isPartiallySelected ? "#7c3aed" : "var(--border-color)",
              backgroundColor:
                isAllSelected || isPartiallySelected ? "#7c3aed" : "transparent",
            }}
          >
            {isAllSelected && <Check size={12} strokeWidth={3} />}
            {isPartiallySelected && <Minus size={12} strokeWidth={3} />}
          </button>
          <span>Name</span>
        </div>
        <div className="col-span-2">Assignee</div>
        <div className="col-span-2">Due date</div>
        <div className="col-span-2">Priority</div>
        <div className="col-span-1 text-right">+ Add</div>
      </div>

      {STATUS_GROUPS.map((group) => {
        const groupTasks = tasks.filter(
          (t) => (t.statusId || t.status?.toLowerCase().replace(/\s+/g, "_")) === group.id
        );
        const isCollapsed = Boolean(collapsedGroups[group.id]);

        return (
          <div
            key={group.id}
            className="rounded-xl overflow-visible shadow-xs transition-colors"
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-color)",
            }}
          >
            {/* Group Header */}
            <div
              onClick={() => toggleGroup(group.id)}
              className="flex items-center justify-between px-3.5 py-2.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderBottom: "1px solid var(--border-color)",
              }}
            >
              <div className="flex items-center gap-2">
                <button
                  className="transition-colors cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                </button>

                {/* Status Pill matching ClickUp style */}
                <div
                  className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold tracking-wide"
                  style={{
                    backgroundColor: `${group.color}15`,
                    borderColor: `${group.color}40`,
                    color: group.color,
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: group.color }}
                  />
                  <span>{group.name}</span>
                </div>

                <span
                  className="text-[11px] px-1.5 py-0.5 rounded-full font-semibold"
                  style={{
                    backgroundColor: "var(--bg-surface-hover)",
                    color: "var(--text-muted)",
                  }}
                >
                  {groupTasks.length}
                </span>
              </div>
            </div>

            {/* Group Task Rows */}
            {!isCollapsed && (
              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {groupTasks.map((task) => {
                  const prio = getPriority(task.priority);
                  const isDone = group.id === "done";
                  const isSelected = selectedTaskIds.includes(task._id);

                  return (
                    <div
                      key={task._id}
                      className={`grid grid-cols-12 gap-3 px-4 py-2.5 items-center transition-colors group cursor-pointer ${
                        isSelected
                          ? "bg-purple-500/10 hover:bg-purple-500/15"
                          : "hover:bg-[var(--bg-surface-hover)]"
                      }`}
                      onClick={() => onSelectTask(task)}
                    >
                      {/* Name + checkbox + hover edit pen */}
                      <div className="col-span-5 flex items-center gap-2.5 overflow-hidden">
                        {/* Task Select Checkbox */}
                        <button
                          type="button"
                          onClick={(e) => handleToggleSelectTask(task._id, e)}
                          className={`w-4 h-4 rounded flex items-center justify-center transition-all shrink-0 cursor-pointer border ${
                            isSelected
                              ? "bg-purple-600 border-purple-600 text-white shadow-xs"
                              : "border-[var(--border-color)] group-hover:border-purple-400 bg-transparent"
                          }`}
                        >
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </button>

                        {/* Status / Done Indicator circle */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleComplete(task._id, group.id);
                          }}
                          className="text-gray-400 hover:text-emerald-500 transition-colors shrink-0"
                          title={isDone ? "Mark incomplete" : "Mark done"}
                        >
                          {isDone ? (
                            <CheckCircle2 size={15} className="text-emerald-500" />
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border border-dashed border-gray-400 hover:border-emerald-500" />
                          )}
                        </button>

                        {editingTaskId === task._id ? (
                          <div
                            className="flex items-center gap-1 flex-1 min-w-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleSaveTitle(task._id);
                                if (e.key === "Escape") setEditingTaskId(null);
                              }}
                              className="flex-1 px-2 py-0.5 rounded text-xs outline-none border border-purple-500 bg-[var(--bg-card)] text-[var(--text-primary)]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveTitle(task._id)}
                              className="p-1 text-emerald-400 hover:text-emerald-300 rounded"
                              title="Save"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(null)}
                              className="p-1 text-gray-400 hover:text-gray-200 rounded"
                              title="Cancel"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 overflow-hidden flex-1 min-w-0">
                            <span
                              className={`text-xs truncate font-medium ${
                                isDone ? "line-through opacity-60" : ""
                              }`}
                              style={{ color: "var(--text-primary)" }}
                            >
                              {task.title}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingTaskId(task._id);
                                setEditingTitle(task.title);
                              }}
                              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-white/10 rounded text-gray-400 hover:text-white shrink-0"
                              title="Rename task"
                            >
                              <Pencil size={13} />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Assignee column with popup */}
                      <div className="col-span-2 relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenAssigneeTaskId(
                              openAssigneeTaskId === task._id ? null : task._id
                            );
                            setOpenDueDateTaskId(null);
                            setOpenPriorityTaskId(null);
                          }}
                          className="flex items-center gap-1.5 overflow-hidden text-xs py-1 px-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors w-full text-left"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-medium border"
                            style={{
                              backgroundColor: "var(--bg-surface-hover)",
                              borderColor: "var(--border-color)",
                              color: "var(--text-primary)",
                            }}
                          >
                            {task.assigneeName ? (
                              task.assigneeName.charAt(0).toUpperCase()
                            ) : (
                              <User size={11} className="text-gray-400" />
                            )}
                          </div>
                          <span className="truncate text-[11px]">
                            {task.assigneeName || "Unassigned"}
                          </span>
                        </button>

                        {openAssigneeTaskId === task._id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-full left-0 mt-1 w-56 z-50 rounded-xl border p-2 shadow-2xl space-y-1 text-xs"
                            style={{
                              backgroundColor: "var(--bg-card)",
                              borderColor: "var(--border-color)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <div className="px-2 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                              Assignee
                            </div>

                            <div className="px-1 py-1">
                              <input
                                type="text"
                                placeholder="Search member..."
                                value={assigneeSearch}
                                onChange={(e) => setAssigneeSearch(e.target.value)}
                                className="w-full px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] outline-none"
                              />
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-0.5">
                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdateTask(task._id, {
                                    assigneeName: "",
                                    assigneeId: null,
                                    assigneeIds: [],
                                  });
                                  setOpenAssigneeTaskId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
                              >
                                <div className="w-5 h-5 rounded-full bg-gray-700 text-gray-300 flex items-center justify-center text-[10px]">
                                  <User size={10} />
                                </div>
                                <span className="text-gray-400 font-medium">Unassigned</span>
                                {!task.assigneeName && (
                                  <Check size={12} className="ml-auto text-emerald-400" />
                                )}
                              </button>

                              {filteredMembers.map((m, idx) => {
                                const name = m.name || m.email || "Member";
                                const isSelected =
                                  task.assigneeName === name ||
                                  task.assigneeId === (m.userId || m.id);
                                return (
                                  <button
                                    key={m.id || m.userId || idx}
                                    type="button"
                                    onClick={() => {
                                      handleUpdateTask(task._id, {
                                        assigneeName: name,
                                        assigneeId: m.userId || m.id,
                                        assigneeIds: [m.userId || m.id].filter(Boolean),
                                      });
                                      setOpenAssigneeTaskId(null);
                                    }}
                                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
                                  >
                                    <div className="w-5 h-5 rounded-full bg-purple-600/30 text-purple-300 font-bold flex items-center justify-center text-[10px] shrink-0 border border-purple-500/30">
                                      {name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="truncate flex-1">
                                      <div className="truncate" style={{ color: "var(--text-primary)" }}>{name}</div>
                                      {m.email && m.name && (
                                        <div className="truncate text-[10px] text-gray-400">
                                          {m.email}
                                        </div>
                                      )}
                                    </div>
                                    {isSelected && (
                                      <Check size={12} className="ml-auto text-emerald-400 shrink-0" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Due Date column with popup */}
                      <div className="col-span-2 relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenDueDateTaskId(
                              openDueDateTaskId === task._id ? null : task._id
                            );
                            setOpenAssigneeTaskId(null);
                            setOpenPriorityTaskId(null);
                          }}
                          className="flex items-center gap-1.5 text-xs py-1 px-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors w-full text-left"
                          style={{ color: "var(--text-secondary)" }}
                        >
                          {task.dueDate ? (
                            <>
                              <Calendar size={12} className="shrink-0 text-purple-400" />
                              <span className="text-[11px] font-medium">
                                {format(new Date(task.dueDate), "MMM d")}
                              </span>
                            </>
                          ) : (
                            <div className="flex items-center gap-1 text-[11px] text-gray-400 opacity-60 group-hover:opacity-100">
                              <Calendar size={12} />
                              <span>No date</span>
                            </div>
                          )}
                        </button>

                        {openDueDateTaskId === task._id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-full left-0 mt-1 w-56 z-50 rounded-xl border p-2.5 shadow-2xl space-y-2 text-xs"
                            style={{
                              backgroundColor: "var(--bg-card)",
                              borderColor: "var(--border-color)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <div className="px-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                              Set Due Date
                            </div>

                            <div className="space-y-1">
                              <button
                                type="button"
                                onClick={() => {
                                  handleUpdateTask(task._id, {
                                    dueDate: new Date().toISOString(),
                                  });
                                  setOpenDueDateTaskId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
                              >
                                <Clock size={13} className="text-emerald-400" />
                                <span>Today</span>
                                <span className="ml-auto text-[10px] text-gray-400">
                                  {format(new Date(), "MMM d")}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const tmr = new Date();
                                  tmr.setDate(tmr.getDate() + 1);
                                  handleUpdateTask(task._id, { dueDate: tmr.toISOString() });
                                  setOpenDueDateTaskId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
                              >
                                <Calendar size={13} className="text-blue-400" />
                                <span>Tomorrow</span>
                                <span className="ml-auto text-[10px] text-gray-400">
                                  {format(new Date(Date.now() + 86400000), "MMM d")}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  const nxt = new Date();
                                  nxt.setDate(nxt.getDate() + 7);
                                  handleUpdateTask(task._id, { dueDate: nxt.toISOString() });
                                  setOpenDueDateTaskId(null);
                                }}
                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
                              >
                                <Calendar size={13} className="text-purple-400" />
                                <span>Next Week</span>
                                <span className="ml-auto text-[10px] text-gray-400">
                                  {format(new Date(Date.now() + 7 * 86400000), "MMM d")}
                                </span>
                              </button>

                              {task.dueDate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleUpdateTask(task._id, { dueDate: null });
                                    setOpenDueDateTaskId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-red-500/10 text-red-400 transition-colors text-left"
                                >
                                  <X size={13} />
                                  <span>Clear Due Date</span>
                                </button>
                              )}
                            </div>

                            <div className="pt-2 border-t border-[var(--border-color)]">
                              <label className="block text-[10px] text-gray-400 mb-1">
                                Custom Date
                              </label>
                              <input
                                type="date"
                                value={
                                  task.dueDate
                                    ? new Date(task.dueDate).toISOString().split("T")[0]
                                    : ""
                                }
                                onChange={(e) => {
                                  if (e.target.value) {
                                    handleUpdateTask(task._id, {
                                      dueDate: new Date(e.target.value).toISOString(),
                                    });
                                    setOpenDueDateTaskId(null);
                                  }
                                }}
                                className="w-full px-2 py-1 bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-lg text-xs text-[var(--text-primary)] outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Priority column with popup */}
                      <div className="col-span-2 relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenPriorityTaskId(
                              openPriorityTaskId === task._id ? null : task._id
                            );
                            setOpenAssigneeTaskId(null);
                            setOpenDueDateTaskId(null);
                          }}
                          className="flex items-center py-1 px-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors w-full text-left"
                        >
                          {task.priority && task.priority !== "none" ? (
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-md border flex items-center gap-1 font-semibold"
                              style={{
                                backgroundColor: `${prio.color}15`,
                                borderColor: `${prio.color}35`,
                                color: prio.color,
                              }}
                            >
                              <span>{prio.icon}</span>
                              <span>{prio.name}</span>
                            </span>
                          ) : (
                            <span className="text-gray-400 opacity-50 group-hover:opacity-100 flex items-center gap-1 text-[11px]">
                              <Flag size={12} />
                              <span>No Priority</span>
                            </span>
                          )}
                        </button>

                        {openPriorityTaskId === task._id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="absolute top-full left-0 mt-1 w-48 z-50 rounded-xl border p-2 shadow-2xl space-y-1 text-xs"
                            style={{
                              backgroundColor: "var(--bg-card)",
                              borderColor: "var(--border-color)",
                              color: "var(--text-primary)",
                            }}
                          >
                            <div className="px-2 py-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                              Select Priority
                            </div>

                            {PRIORITIES.map((pr) => {
                              const isSelected = getPriority(task.priority).id === pr.id;
                              return (
                                <button
                                  key={pr.id}
                                  type="button"
                                  onClick={() => {
                                    handleUpdateTask(task._id, { priority: pr.id });
                                    setOpenPriorityTaskId(null);
                                  }}
                                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-surface-hover)] transition-colors text-left"
                                >
                                  <span className="text-sm">{pr.icon}</span>
                                  <span
                                    className="font-medium flex-1"
                                    style={{ color: pr.color }}
                                  >
                                    {pr.name}
                                  </span>
                                  {isSelected && (
                                    <Check size={12} className="text-emerald-400 shrink-0" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Story Points / Add */}
                      <div className="col-span-1 text-right text-xs font-mono text-gray-400">
                        {task.storyPoints ?? "—"}
                      </div>
                    </div>
                  );
                })}

                {/* Inline Quick Add Task */}
                <div
                  className="px-4 py-2.5 transition-colors"
                  style={{ backgroundColor: "var(--bg-surface)" }}
                >
                  {addingForStatus === group.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        autoFocus
                        placeholder="Task title..."
                        value={newTitle[group.id] || ""}
                        onChange={(e) =>
                          setNewTitle((prev) => ({ ...prev, [group.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleQuickAdd(group.id);
                          if (e.key === "Escape") setAddingForStatus(null);
                        }}
                        className="flex-1 px-3 py-1.5 rounded-lg text-xs outline-none border transition-all"
                        style={{
                          backgroundColor: "var(--bg-card)",
                          borderColor: "var(--border-color)",
                          color: "var(--text-primary)",
                        }}
                      />
                      <button
                        onClick={() => handleQuickAdd(group.id)}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors shadow-sm"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setAddingForStatus(null)}
                        className="px-2.5 py-1.5 text-xs rounded-lg transition-colors hover:opacity-80"
                        style={{ color: "var(--text-muted)" }}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setAddingForStatus(group.id)}
                      className="flex items-center gap-1.5 text-xs font-medium hover:text-emerald-500 transition-colors py-1"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Plus size={14} />
                      <span>Add Task</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Floating Multi-Task Action Bar */}
      <TaskSelectionActionBar
        selectedCount={selectedTaskIds.length}
        onClearSelection={handleClearSelection}
        onUpdateStatus={handleBulkStatus}
        onUpdateAssignee={handleBulkAssignee}
        onUpdateDueDate={handleBulkDueDate}
        onAddTag={handleBulkAddTag}
        onDelete={handleBulkDelete}
        onDuplicate={handleBulkDuplicate}
        onCopy={handleCopy}
        members={members}
      />
    </div>
  );
}

