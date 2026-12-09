"use client";

import { useState } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus } from "lucide-react";
import { getPriority } from "@/lib/priority";
import type { TaskItem } from "./TaskDetailModal";

interface CalendarViewProps {
  tasks: TaskItem[];
  onSelectTask: (task: TaskItem) => void;
  onTaskCreate?: (title: string, dueDate: string) => Promise<void>;
}

export function CalendarView({ tasks, onSelectTask, onTaskCreate }: CalendarViewProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart);
  const endDate = endOfWeek(monthEnd);

  const days = eachDayOfInterval({ start: startDate, end: endDate });

  const handleCreateForDay = async (day: Date) => {
    if (!newTaskTitle.trim() || !onTaskCreate || isCreating) return;
    setIsCreating(true);
    try {
      const dateStr = format(day, "yyyy-MM-dd");
      await onTaskCreate(newTaskTitle.trim(), dateStr);
      setNewTaskTitle("");
      setSelectedDay(null);
    } catch (err) {
      console.error(err);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="w-full flex flex-col h-[calc(100vh-180px)] select-none">
      {/* Calendar Header Controls */}
      <div className="flex items-center justify-between py-3 px-1">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <CalendarIcon size={18} className="text-emerald-500" />
            <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
              {format(currentMonth, "MMMM yyyy")}
            </h2>
          </div>
          <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
            {tasks.length} {tasks.length === 1 ? "task" : "tasks"} total
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onTaskCreate && (
            <button
              onClick={() => {
                setSelectedDay(new Date());
              }}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl text-white bg-emerald-600 hover:bg-emerald-500 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Task</span>
            </button>
          )}

          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentMonth(new Date())}
              className="px-2.5 py-1 text-xs rounded-lg transition-colors border cursor-pointer"
              style={{
                color: "var(--text-secondary)",
                borderColor: "var(--border-color)",
                backgroundColor: "var(--bg-card)",
              }}
            >
              Today
            </button>
            <button
              onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
              className="p-1 rounded-lg transition-colors border cursor-pointer"
              style={{
                color: "var(--text-secondary)",
                borderColor: "var(--border-color)",
                backgroundColor: "var(--bg-card)",
              }}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
              className="p-1 rounded-lg transition-colors border cursor-pointer"
              style={{
                color: "var(--text-secondary)",
                borderColor: "var(--border-color)",
                backgroundColor: "var(--bg-card)",
              }}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Weekday Labels */}
      <div 
        className="grid grid-cols-7 text-center border-b py-2 text-[11px] font-semibold uppercase tracking-wider rounded-t-xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-color)",
          color: "var(--text-muted)",
        }}
      >
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div key={day}>{day}</div>
        ))}
      </div>

      {/* Days Grid */}
      <div 
        className="grid grid-cols-7 flex-1 border-l border-t"
        style={{
          borderColor: "var(--border-color)",
          backgroundColor: "var(--bg-surface)",
        }}
      >
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, monthStart);
          const isToday = isSameDay(day, new Date());
          const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;

          // Filter tasks assigned to or due on this date
          const dayTasks = tasks.filter((t) => {
            const dateVal = t.dueDate || (t as any).dueDateEnd || (t as any).dueDateStart || (t as any).startDate;
            if (!dateVal) return false;
            try {
              return isSameDay(new Date(dateVal), day);
            } catch {
              return false;
            }
          });

          return (
            <div
              key={day.toISOString()}
              className="min-h-[100px] border-r border-b p-1.5 flex flex-col transition-colors group relative"
              style={{
                borderColor: "var(--border-color)",
                backgroundColor: isToday
                  ? "rgba(16, 185, 129, 0.04)"
                  : isCurrentMonth
                  ? "var(--bg-card)"
                  : "var(--bg-app)",
                opacity: isCurrentMonth ? 1 : 0.5,
              }}
            >
              {/* Day Header */}
              <div className="flex items-center justify-between mb-1">
                <span
                  className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: isToday ? "var(--accent-green)" : "transparent",
                    color: isToday ? "#ffffff" : isCurrentMonth ? "var(--text-primary)" : "var(--text-muted)",
                  }}
                >
                  {format(day, "d")}
                </span>

                <div className="flex items-center gap-1">
                  {dayTasks.length > 0 && (
                    <span className="text-[10px] text-gray-400 font-semibold">
                      {dayTasks.length}
                    </span>
                  )}
                  {onTaskCreate && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedDay(isSelected ? null : day);
                        setNewTaskTitle("");
                      }}
                      title="Add task on this date"
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-emerald-500/20 text-emerald-400 transition-all cursor-pointer"
                    >
                      <Plus size={12} />
                    </button>
                  )}
                </div>
              </div>

              {/* Inline Quick Add for this Day */}
              {isSelected && onTaskCreate && (
                <div
                  className="mb-1.5 p-1.5 rounded-xl border shadow-lg z-10 animate-in fade-in"
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    backgroundColor: "var(--bg-card)",
                    borderColor: "var(--accent-green)",
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    placeholder="New task title..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateForDay(day);
                      if (e.key === "Escape") setSelectedDay(null);
                    }}
                    className="w-full px-2 py-1 text-[11px] rounded-lg outline-none"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-color)",
                      color: "var(--text-primary)",
                    }}
                  />
                  <div className="flex items-center justify-end gap-1 mt-1">
                    <button
                      type="button"
                      onClick={() => setSelectedDay(null)}
                      className="px-1.5 py-0.5 text-[10px] cursor-pointer hover:opacity-80"
                      style={{ color: "var(--text-muted)" }}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateForDay(day)}
                      disabled={!newTaskTitle.trim() || isCreating}
                      className="px-2 py-0.5 text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md disabled:opacity-50 cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )}

              {/* Task Chips */}
              <div className="flex-1 space-y-1 overflow-y-auto max-h-28 pr-0.5">
                {dayTasks.map((task) => {
                  const prio = getPriority(task.priority);
                  const isDone = (task as any).statusId === "done" || task.status === "done";
                  return (
                    <div
                      key={task._id}
                      onClick={() => onSelectTask(task)}
                      className={`p-1.5 rounded-lg text-[11px] truncate cursor-pointer font-medium hover:scale-[1.02] transition-all border flex items-center justify-between gap-1 shadow-xs ${
                        isDone ? "line-through opacity-60" : ""
                      }`}
                      style={{
                        backgroundColor: `${prio.color}15`,
                        borderColor: `${prio.color}40`,
                        color: prio.color,
                      }}
                    >
                      <div className="flex items-center gap-1 truncate min-w-0">
                        <span className="shrink-0 text-[10px]">{prio.icon}</span>
                        <span className="truncate font-medium" style={{ color: "var(--text-primary)" }}>{task.title}</span>
                      </div>
                      {task.assigneeName && (
                        <div
                          className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                          style={{ backgroundColor: "var(--accent-green)" }}
                          title={`Assigned to ${task.assigneeName}`}
                        >
                          {task.assigneeName.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
