"use client";

import { useState, useEffect } from "react";
import { Search, Bell, Plus, X, ArrowRight, CheckSquare } from "lucide-react";
import useSWR from "swr";
import { getPriority } from "@/lib/priority";
import { TaskDetailModal, TaskItem } from "@/components/tasks/TaskDetailModal";
import { NotificationBell } from "@/components/notifications/NotificationBell";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export function AppHeader() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);

  const { data: tasks = [] } = useSWR<TaskItem[]>("/api/tasks", fetcher);

  // Keybinding for ⌘K or Ctrl+K
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const searchResults = tasks.filter((t) => {
    if (!searchQuery.trim()) return false;
    const q = searchQuery.toLowerCase();
    const prio = getPriority(t.priority);
    return (
      t.title.toLowerCase().includes(q) ||
      prio.name.toLowerCase().includes(q) ||
      (t.tags && t.tags.some((tag) => tag.toLowerCase().includes(q))) ||
      (t.assigneeName && t.assigneeName.toLowerCase().includes(q))
    );
  });  return (
    <header
      className="flex items-center justify-between h-13 px-6 shrink-0 relative transition-colors duration-200"
      style={{
        backgroundColor: "var(--bg-header)",
        borderBottom: "1px solid var(--border-color)",
        color: "var(--text-primary)",
      }}
    >
      {/* Search Bar Button */}
      <div className="flex items-center gap-2 relative">
        <button
          id="global-search-btn"
          onClick={() => setSearchOpen(true)}
          className="flex items-center gap-2.5 text-xs transition-colors px-3 py-1.5 rounded-xl w-64 justify-between cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
            color: "var(--text-secondary)",
          }}
        >
          <div className="flex items-center gap-2">
            <Search size={14} style={{ color: "var(--text-muted)" }} />
            <span>Search tasks, priorities...</span>
          </div>
          <kbd
            className="text-[10px] px-1.5 py-0.5 rounded font-mono"
            style={{
              backgroundColor: "var(--bg-surface-hover)",
              color: "var(--text-muted)",
            }}
          >
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Global Interactive Search Modal / Overlay */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl p-4 shadow-2xl space-y-3"
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <div
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
              }}
            >
              <Search size={16} style={{ color: "var(--accent-green)" }} />
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type to search tasks by name, priority (😴 🚨 ⚡ 🚶 🐢), or assignee..."
                className="w-full text-xs bg-transparent outline-none"
                style={{
                  color: "var(--text-primary)",
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Results dropdown list */}
            <div className="max-h-80 overflow-y-auto space-y-1.5 pt-1">
              {!searchQuery.trim() ? (
                <p
                  className="text-xs text-center py-6"
                  style={{ color: "var(--text-muted)" }}
                >
                  Type a task title, tag, or priority symbol to search...
                </p>
              ) : searchResults.length === 0 ? (
                <p
                  className="text-xs text-center py-6"
                  style={{ color: "var(--text-muted)" }}
                >
                  No matching tasks found for &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                searchResults.map((task) => {
                  const prioObj = getPriority(task.priority);

                  return (
                    <div
                      key={task._id}
                      onClick={() => {
                        setSelectedTask(task);
                        setSearchOpen(false);
                      }}
                      className="flex items-center justify-between p-3 rounded-xl cursor-pointer transition-colors"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--border-color)",
                      }}
                    >
                      <div className="flex items-center gap-2.5">
                        <CheckSquare size={15} style={{ color: "var(--accent-green)" }} />
                        <div>
                          <p
                            className="text-xs font-semibold"
                            style={{ color: "var(--text-primary)" }}
                          >
                            {task.title}
                          </p>
                          <p
                            className="text-[10px]"
                            style={{ color: "var(--text-muted)" }}
                          >
                            Status: {task.status}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className="text-[11px] px-2 py-0.5 rounded-md border flex items-center gap-1 font-medium"
                          style={{
                            backgroundColor: `${prioObj.color}15`,
                            borderColor: `${prioObj.color}40`,
                            color: prioObj.color,
                          }}
                        >
                          <span>{prioObj.icon}</span>
                          <span>{prioObj.name}</span>
                        </span>
                        <ArrowRight size={13} style={{ color: "var(--text-muted)" }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Header Actions */}
      <div className="flex items-center gap-2.5">
        <button
          id="new-task-header-btn"
          className="btn-clickup-green py-1.5 px-3.5 text-xs"
        >
          <Plus size={14} />
          New Task
        </button>

        <NotificationBell />
      </div>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onUpdate={async (taskId, updates) => {
            await fetch("/api/tasks", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: taskId, ...updates }),
            });
          }}
        />
      )}
    </header>
  );
}
