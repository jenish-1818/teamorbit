"use client";

import { useState } from "react";
import {
  Flame,
  Plus,
  Play,
  CheckCircle,
  Calendar,
  Layers,
  ArrowRight,
  TrendingDown,
} from "lucide-react";
import { format } from "date-fns";
import { getPriority } from "@/lib/priority";
import { createSprintAction, startSprintAction, closeSprintAction } from "@/actions/sprint";
import { SprintBurndownChart } from "./SprintBurndownChart";
import type { TaskItem } from "./TaskDetailModal";

interface Sprint {
  _id: string;
  name: string;
  goal?: string;
  status: "planning" | "active" | "closed";
  startDate?: string;
  endDate?: string;
  initialStoryPoints?: number;
}

interface SprintBoardProps {
  workspaceId: string;
  spaceId: string;
  listId: string;
  sprints: Sprint[];
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onUpdateTaskSprint: (taskId: string, sprintId: string | null) => Promise<void>;
  onRefresh: () => void;
}

export function SprintBoard({
  workspaceId,
  spaceId,
  listId,
  sprints,
  tasks,
  onSelectTask,
  onUpdateTaskSprint,
  onRefresh,
}: SprintBoardProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [sprintName, setSprintName] = useState("");
  const [sprintGoal, setSprintGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeSprint = sprints.find((s) => s.status === "active");
  const planningSprints = sprints.filter((s) => s.status === "planning");

  const sprintTasks = tasks.filter((t) => activeSprint && t.sprintId === activeSprint._id);
  const backlogTasks = tasks.filter((t) => !t.sprintId);

  const totalSprintPoints = sprintTasks.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
  const completedSprintPoints = sprintTasks
    .filter((t) => t.statusId === "done" || t.status?.toLowerCase() === "done")
    .reduce((sum, t) => sum + (t.storyPoints || 0), 0);

  const handleCreateSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sprintName.trim() || submitting) return;
    setSubmitting(true);
    try {
      await createSprintAction({
        workspaceId,
        spaceId,
        listId,
        name: sprintName.trim(),
        goal: sprintGoal.trim(),
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setSprintName("");
      setSprintGoal("");
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create sprint");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartSprint = async (id: string) => {
    if (!confirm("Start this sprint? This sets the burndown baseline.")) return;
    await startSprintAction(id);
    onRefresh();
  };

  const handleCloseSprint = async (id: string) => {
    if (!confirm("Complete this sprint? Unfinished tasks will return to the backlog.")) return;
    await closeSprintAction(id);
    onRefresh();
  };

  return (
    <div className="w-full space-y-6 pb-20 select-none">
      {/* Top Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Flame size={20} className="text-[#f59e0b]" />
          <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            Sprints & Backlog
          </h2>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-white text-xs font-semibold rounded-xl shadow-md transition-all cursor-pointer"
          style={{ backgroundColor: "var(--accent-green)" }}
        >
          <Plus size={14} />
          <span>New Sprint</span>
        </button>
      </div>

      {/* Burn-down Chart Component for Active Sprint */}
      {activeSprint && (
        <SprintBurndownChart sprint={activeSprint} tasks={sprintTasks} />
      )}

      {/* Active Sprint Management Section */}
      {activeSprint ? (
        <div
          className="rounded-2xl p-5 space-y-4 shadow-sm"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#f59e0b]/20 text-[#f59e0b]">
                <Flame size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    {activeSprint.name}
                  </h3>
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[#f59e0b]/20 text-[#f59e0b]">
                    Active
                  </span>
                </div>
                {activeSprint.goal && (
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                    {activeSprint.goal}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => handleCloseSprint(activeSprint._id)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl transition-all cursor-pointer hover:opacity-85"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-primary)",
                }}
              >
                <CheckCircle size={14} style={{ color: "var(--accent-green)" }} />
                <span>Complete Sprint</span>
              </button>
            </div>
          </div>

          {/* Tasks in active sprint */}
          <div className="pt-2 space-y-1.5">
            <h4
              className="text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-secondary)" }}
            >
              Sprint Tasks ({sprintTasks.length})
            </h4>
            <div
              className="rounded-xl overflow-hidden"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
              }}
            >
              {sprintTasks.length === 0 ? (
                <p className="p-4 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                  No tasks added to this sprint yet. Move tasks from the backlog below!
                </p>
              ) : (
                sprintTasks.map((task) => {
                  const prio = getPriority(task.priority);
                  return (
                    <div
                      key={task._id}
                      onClick={() => onSelectTask(task)}
                      className="p-2.5 flex items-center justify-between cursor-pointer text-xs transition-colors hover:opacity-85"
                      style={{
                        borderBottom: "1px solid var(--border-subtle)",
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                          #{task.seqNumber || task._id.slice(-4)}
                        </span>
                        <span className="font-medium" style={{ color: "var(--text-primary)" }}>
                          {task.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-[10px] px-2 py-0.5 rounded border font-medium"
                          style={{
                            backgroundColor: `${prio.color}15`,
                            borderColor: `${prio.color}30`,
                            color: prio.color,
                          }}
                        >
                          {prio.name}
                        </span>
                        {task.storyPoints && (
                          <span className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>
                            {task.storyPoints} pts
                          </span>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateTaskSprint(task._id, null);
                          }}
                          className="text-[10px] px-2 py-0.5 rounded cursor-pointer transition-colors hover:opacity-80"
                          style={{
                            backgroundColor: "var(--bg-surface-hover)",
                            color: "var(--text-muted)",
                          }}
                        >
                          To Backlog
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : (
        planningSprints.length > 0 && (
          <div
            className="p-4 rounded-2xl flex items-center justify-between"
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-color)",
            }}
          >
            <div className="flex items-center gap-2">
              <Layers size={18} className="text-[#3b82f6]" />
              <div>
                <h3 className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                  {planningSprints[0].name}
                </h3>
                <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>Sprint in planning stage</p>
              </div>
            </div>
            <button
              onClick={() => handleStartSprint(planningSprints[0]._id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
              style={{ backgroundColor: "var(--accent-green)" }}
            >
              <Play size={13} />
              <span>Start Sprint</span>
            </button>
          </div>
        )
      )}

      {/* Backlog Section */}
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        <div
          className="p-3.5 flex items-center justify-between"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderBottom: "1px solid var(--border-color)",
          }}
        >
          <div className="flex items-center gap-2">
            <Layers size={16} style={{ color: "var(--text-muted)" }} />
            <h3
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--text-primary)" }}
            >
              Product Backlog ({backlogTasks.length})
            </h3>
          </div>
        </div>

        <div>
          {backlogTasks.length === 0 ? (
            <p className="p-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
              Backlog is empty. All tasks are currently assigned to sprints!
            </p>
          ) : (
            backlogTasks.map((task) => {
              const prio = getPriority(task.priority);
              return (
                <div
                  key={task._id}
                  onClick={() => onSelectTask(task)}
                  className="p-2.5 flex items-center justify-between cursor-pointer text-xs transition-colors hover:opacity-85"
                  style={{
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[11px]" style={{ color: "var(--text-muted)" }}>
                      #{task.seqNumber || task._id.slice(-4)}
                    </span>
                    <span className="font-medium" style={{ color: "var(--text-primary)" }}>
                      {task.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] px-2 py-0.5 rounded border"
                      style={{
                        backgroundColor: `${prio.color}15`,
                        borderColor: `${prio.color}30`,
                        color: prio.color,
                      }}
                    >
                      {prio.name}
                    </span>
                    {task.storyPoints && (
                      <span className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>
                        {task.storyPoints} pts
                      </span>
                    )}
                    {activeSprint && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdateTaskSprint(task._id, activeSprint._id);
                        }}
                        className="flex items-center gap-1 text-[11px] px-2.5 py-1 font-semibold rounded-lg transition-colors cursor-pointer"
                        style={{
                          backgroundColor: "var(--accent-green-bg)",
                          color: "var(--accent-green)",
                        }}
                      >
                        <span>Move to Sprint</span>
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* New Sprint Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl p-5 shadow-2xl space-y-4"
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <h3 className="text-sm font-bold">Create New Sprint</h3>
            <form onSubmit={handleCreateSprint} className="space-y-3">
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Sprint Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Sprint 1, Q3 Iteration A"
                  value={sprintName}
                  onChange={(e) => setSprintName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Sprint Goal
                </label>
                <input
                  type="text"
                  placeholder="What is this sprint's key objective?"
                  value={sprintGoal}
                  onChange={(e) => setSprintGoal(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    className="block text-[11px] font-medium mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-xl text-xs outline-none"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-color)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
                <div>
                  <label
                    className="block text-[11px] font-medium mb-1"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    End Date
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-xl text-xs outline-none"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-color)",
                      color: "var(--text-primary)",
                    }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 text-xs hover:opacity-80 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 text-white text-xs font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: "var(--accent-green)" }}
                >
                  {submitting ? "Creating..." : "Create Sprint"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
