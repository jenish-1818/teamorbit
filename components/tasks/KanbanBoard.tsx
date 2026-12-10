"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCorners,
  type DragStartEvent,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useSortable } from "@dnd-kit/sortable";
import { useDroppable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, MoreHorizontal, Calendar, User, CheckSquare } from "lucide-react";

export interface Task {
  _id: string;
  title: string;
  status: string;
  priority?: string;
  dueDate?: string;
  assigneeName?: string;
  tags?: string[];
}

interface Status {
  id: string;
  name: string;
  color: string;
}

interface KanbanBoardProps {
  tasks: Task[];
  statuses: Status[];
  projectId: string;
  onTaskUpdate: (taskId: string, updates: Partial<Task>) => Promise<void>;
  onTaskCreate: (title: string, status: string) => Promise<void>;
  onTaskClick?: (task: Task) => void;
}

import { getPriority } from "@/lib/priority";

function SortableTaskCard({
  task,
  onClick,
}: {
  task: Task;
  onClick?: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: task._id, data: { type: "task", task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const prio = getPriority(task.priority);

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`rounded-xl p-3.5 select-none transition-all cursor-pointer shadow-xs ${
        isDragging ? "scale-105 shadow-2xl" : ""
      }`}
      style={{
        ...style,
        backgroundColor: "var(--bg-card)",
        border: `1px solid ${isDragging ? "var(--accent-green)" : "var(--border-color)"}`,
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <p
          className="text-xs font-semibold leading-snug line-clamp-2"
          style={{ color: "var(--text-primary)" }}
        >
          {task.title}
        </p>
        <span
          className="text-[11px] px-1.5 py-0.5 rounded border flex items-center gap-1 shrink-0 font-medium"
          style={{ backgroundColor: `${prio.color}15`, borderColor: `${prio.color}40`, color: prio.color }}
        >
          <span>{prio.icon}</span>
        </span>
      </div>

      {/* Tags */}
      {task.tags && task.tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-3">
          {task.tags.map((t) => (
            <span
              key={t}
              className="text-[10px] px-2 py-0.5 rounded-full font-normal"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-secondary)",
                border: "1px solid var(--border-color)",
              }}
            >
              {t}
            </span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div
        className="flex items-center justify-between pt-2 text-[11px]"
        style={{
          borderTop: "1px solid var(--border-subtle)",
          color: "var(--text-muted)",
        }}
      >
        <div className="flex items-center gap-1">
          <span className="text-[10px] font-mono" style={{ color: "var(--text-muted)" }}>#1</span>
        </div>

        <div className="flex items-center gap-2">
          {task.dueDate && (
            <div className="flex items-center gap-1 text-[11px]" style={{ color: "var(--text-secondary)" }}>
              <Calendar size={11} />
              {new Date(task.dueDate).toLocaleDateString("en", { month: "short", day: "numeric" })}
            </div>
          )}
          <div
            className="w-5 h-5 rounded-full text-white text-[9px] font-bold flex items-center justify-center shadow-xs"
            style={{ backgroundColor: "var(--accent-green)" }}
          >
            {task.assigneeName ? task.assigneeName.slice(0, 2).toUpperCase() : "??"}
          </div>
        </div>
      </div>
    </div>
  );
}

function OverlayTaskCard({ task }: { task: Task }) {
  const prio = getPriority(task.priority);

  return (
    <div
      className="rounded-xl p-3.5 select-none shadow-2xl scale-105 rotate-2"
      style={{
        backgroundColor: "var(--bg-card)",
        border: "1px solid var(--accent-green)",
        width: 280,
      }}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="text-xs font-semibold leading-snug line-clamp-2" style={{ color: "var(--text-primary)" }}>
          {task.title}
        </p>
        <span
          className="text-[11px] px-1.5 py-0.5 rounded border flex items-center gap-1 shrink-0 font-medium"
          style={{ backgroundColor: `${prio.color}15`, borderColor: `${prio.color}40`, color: prio.color }}
        >
          <span>{prio.icon}</span>
        </span>
      </div>
    </div>
  );
}

function KanbanColumn({
  status,
  tasks,
  onAddTask,
  onTaskClick,
  isOver,
}: {
  status: Status;
  tasks: Task[];
  onAddTask: (title: string, statusId: string) => void;
  onTaskClick?: (task: Task) => void;
  isOver?: boolean;
}) {
  const [isAdding, setIsAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  // Make the column itself a droppable area
  const { setNodeRef } = useDroppable({
    id: `column-${status.id}`,
    data: { type: "column", statusId: status.id },
  });

  function handleAddKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && newTitle.trim()) {
      onAddTask(newTitle.trim(), status.id);
      setNewTitle("");
      setIsAdding(false);
    }
    if (e.key === "Escape") {
      setIsAdding(false);
      setNewTitle("");
    }
  }

  return (
    <div
      ref={setNodeRef}
      className={`rounded-2xl p-3 flex flex-col min-w-[300px] max-w-[300px] h-full shadow-xs transition-all duration-200 ${
        isOver ? "ring-2 ring-offset-2" : ""
      }`}
      style={{
        backgroundColor: "var(--bg-surface)",
        border: `1px solid ${isOver ? status.color : "var(--border-color)"}`,
        ...(isOver ? { ringColor: status.color, boxShadow: `0 0 0 2px ${status.color}40` } : {}),
      }}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between mb-3 px-1 py-1">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: status.color }} />
          <span
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-primary)" }}
          >
            {status.name}
          </span>
          <span
            className="text-[11px] font-semibold px-2 py-0.5 rounded-full"
            style={{
              backgroundColor: `${status.color}22`,
              color: status.color,
            }}
          >
            {tasks.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsAdding(true)}
            className="w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer hover:opacity-80"
            style={{ color: "var(--text-muted)" }}
          >
            <Plus size={14} />
          </button>
          <button
            className="w-6 h-6 rounded flex items-center justify-center transition-colors cursor-pointer hover:opacity-80"
            style={{ color: "var(--text-muted)" }}
          >
            <MoreHorizontal size={14} />
          </button>
        </div>
      </div>

      {/* Tasks List */}
      <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
        <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5 min-h-[60px]">
          <AnimatePresence>
            {tasks.map((task) => (
              <motion.div
                key={task._id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.15 }}
              >
                <SortableTaskCard task={task} onClick={() => onTaskClick?.(task)} />
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Add Task Inline */}
          <AnimatePresence>
            {isAdding && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <textarea
                  autoFocus
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  onKeyDown={handleAddKeyDown}
                  onBlur={() => { setIsAdding(false); setNewTitle(""); }}
                  placeholder="Task name... (press Enter)"
                  rows={2}
                  className="w-full text-xs rounded-xl p-3 resize-none outline-none"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--accent-green)",
                    color: "var(--text-primary)",
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Empty column drop target hint */}
          {tasks.length === 0 && !isAdding && (
            <div
              className="rounded-xl border-2 border-dashed p-6 text-center text-xs"
              style={{
                borderColor: isOver ? status.color : "var(--border-color)",
                color: "var(--text-muted)",
              }}
            >
              Drop tasks here
            </div>
          )}
        </div>
      </SortableContext>

      {/* Add Task Button */}
      {!isAdding && (
        <button
          onClick={() => setIsAdding(true)}
          className="flex items-center gap-1.5 w-full mt-2 px-2.5 py-2 text-xs rounded-xl transition-colors cursor-pointer"
          style={{ color: "var(--text-muted)" }}
        >
          <Plus size={13} />
          Add task
        </button>
      )}
    </div>
  );
}

export function KanbanBoard({
  tasks,
  statuses,
  projectId,
  onTaskUpdate,
  onTaskCreate,
  onTaskClick,
}: KanbanBoardProps) {
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [overColumnId, setOverColumnId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const getTasksByStatus = (statusId: string) =>
    tasks.filter((t) => (t.status || "todo") === statusId);

  // Helper: resolve a droppable/sortable ID to a status ID
  function resolveStatusId(id: string | number): string | null {
    const idStr = String(id);

    // If it's a column droppable ID like "column-todo"
    if (idStr.startsWith("column-")) {
      return idStr.replace("column-", "");
    }

    // If it's a status ID directly
    if (statuses.some((s) => s.id === idStr)) {
      return idStr;
    }

    // If it's a task ID, find which status that task belongs to
    const task = tasks.find((t) => t._id === idStr);
    if (task) {
      return task.status || "todo";
    }

    return null;
  }

  function handleDragStart(event: DragStartEvent) {
    const task = tasks.find((t) => t._id === event.active.id);
    setActiveTask(task || null);
  }

  function handleDragOver(event: DragOverEvent) {
    const { over } = event;
    if (!over) {
      setOverColumnId(null);
      return;
    }
    const statusId = resolveStatusId(over.id);
    setOverColumnId(statusId);
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTask(null);
    setOverColumnId(null);

    if (!over || !active.id) return;

    const activeTaskId = String(active.id);
    const targetStatusId = resolveStatusId(over.id);

    if (!targetStatusId) return;

    // Find current task to check if status actually changed
    const currentTask = tasks.find((t) => t._id === activeTaskId);
    if (!currentTask) return;

    const currentStatus = currentTask.status || "todo";
    if (currentStatus === targetStatusId) return; // No change

    await onTaskUpdate(activeTaskId, { status: targetStatusId });
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4 h-full">
        {statuses.map((status) => (
          <KanbanColumn
            key={status.id}
            status={status}
            tasks={getTasksByStatus(status.id)}
            onAddTask={onTaskCreate}
            onTaskClick={onTaskClick}
            isOver={overColumnId === status.id}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={{ duration: 200, easing: "ease" }}>
        {activeTask ? <OverlayTaskCard task={activeTask} /> : null}
      </DragOverlay>
    </DndContext>
  );
}
