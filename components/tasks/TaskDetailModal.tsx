"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Pin,
  Link as LinkIcon,
  Eye,
  MoreHorizontal,
  Calendar,
  User,
  Tag,
  Flag,
  ChevronDown,
  ChevronRight,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Code,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Heading3,
  Quote,
  Paperclip,
  Image as ImageIcon,
  Smile,
  AtSign,
  Plus,
  Send,
  CheckSquare,
  GitBranch,
} from "lucide-react";

export interface TaskItem {
  _id: string;
  title: string;
  description?: string;
  status: string;
  statusId?: string;
  priority?: string;
  startDate?: string;
  dueDate?: string;
  assigneeName?: string;
  assigneeEmail?: string;
  assigneeId?: string;
  assigneeIds?: string[];
  tags?: string[];
  seqNumber?: number;
  workspaceId?: string;
  spaceId?: string;
  listId?: string;
  storyPoints?: number;
  sprintId?: string;
  subtasks?: { id: string; title: string; completed: boolean }[];
  dependencies?: { id: string; title: string }[];
  comments?: { id: string; author: string; text: string; createdAt: string }[];
  createdAt?: string;
  updatedAt?: string;
}

interface TaskDetailModalProps {
  task: TaskItem | null;
  projectName?: string;
  onClose: () => void;
  onUpdate: (taskId: string, updates: Partial<TaskItem>) => void;
}

import { PRIORITIES } from "@/lib/priority";

const STATUSES = [
  { id: "todo", name: "Todo", color: "#94a3b8" },
  { id: "in-progress", name: "In Progress", color: "#3b82f6" },
  { id: "review", name: "Review", color: "#a855f7" },
  { id: "done", name: "Done", color: "#10b981" },
];

export function TaskDetailModal({
  task,
  projectName = "Project",
  onClose,
  onUpdate,
}: TaskDetailModalProps) {
  const [title, setTitle] = useState(task?.title || "");
  const [description, setDescription] = useState(task?.description || "");
  const [status, setStatus] = useState(task?.status || "todo");
  const [priority, setPriority] = useState(task?.priority || "no-priority");
  const [startDate, setStartDate] = useState(task?.startDate || "");
  const [dueDate, setDueDate] = useState(task?.dueDate || "");
  const [tags, setTags] = useState<string[]>(task?.tags || ["demo"]);
  const [newTagInput, setNewTagInput] = useState("");
  const [showTagInput, setShowTagInput] = useState(false);

  // Subtasks state
  const [subtasks, setSubtasks] = useState(
    task?.subtasks || [
      {
        id: "st-1",
        title: "Try marking this subtask complete",
        completed: false,
      },
      { id: "st-2", title: "Add another subtask below", completed: false },
    ],
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [subtasksOpen, setSubtasksOpen] = useState(true);

  // Comments state
  const [comments, setComments] = useState(task?.comments || []);
  const [newCommentText, setNewCommentText] = useState("");

  useEffect(() => {
    if (task) {
      setTitle(task.title || "");
      setDescription(task.description || "");
      setStatus(task.status || "todo");
      setPriority(task.priority || "no-priority");
      setStartDate(task.startDate || "");
      setDueDate(task.dueDate || "");
      setTags(task.tags || ["demo"]);
      setSubtasks(
        task.subtasks || [
          {
            id: "st-1",
            title: "Try marking this subtask complete",
            completed: false,
          },
          { id: "st-2", title: "Add another subtask below", completed: false },
        ],
      );
      setComments(task.comments || []);
    }
  }, [task]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (task) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [task, onClose]);

  if (!task) return null;

  function handleSaveTitle(newVal: string) {
    setTitle(newVal);
    onUpdate(task!._id, { title: newVal });
  }

  function handleStatusChange(newStatus: string) {
    setStatus(newStatus);
    onUpdate(task!._id, { status: newStatus });
  }

  function handlePriorityChange(newPriority: string) {
    setPriority(newPriority);
    onUpdate(task!._id, { priority: newPriority });
  }

  function handleToggleSubtask(id: string) {
    const updated = subtasks.map((st) =>
      st.id === id ? { ...st, completed: !st.completed } : st,
    );
    setSubtasks(updated);
    onUpdate(task!._id, { subtasks: updated });
  }

  function handleAddSubtask() {
    if (!newSubtaskTitle.trim()) return;
    const updated = [
      ...subtasks,
      {
        id: `st-${Date.now()}`,
        title: newSubtaskTitle.trim(),
        completed: false,
      },
    ];
    setSubtasks(updated);
    setNewSubtaskTitle("");
    onUpdate(task!._id, { subtasks: updated });
  }

  function handleAddTag() {
    if (!newTagInput.trim()) return;
    const updated = [...tags, newTagInput.trim().toLowerCase()];
    setTags(updated);
    setNewTagInput("");
    setShowTagInput(false);
    onUpdate(task!._id, { tags: updated });
  }

  function handleRemoveTag(tagToRemove: string) {
    const updated = tags.filter((t) => t !== tagToRemove);
    setTags(updated);
    onUpdate(task!._id, { tags: updated });
  }

  function handleAddComment() {
    if (!newCommentText.trim()) return;
    const newComment = {
      id: `c-${Date.now()}`,
      author: task?.assigneeName || "Jenish Bhadani",
      text: newCommentText.trim(),
      createdAt: "Just now",
    };
    const updated = [...comments, newComment];
    setComments(updated);
    setNewCommentText("");
    onUpdate(task!._id, { comments: updated });
  }

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 sm:p-6 overflow-hidden"
        onClick={onClose}
      >
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, scale: 0.98, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98, y: 12 }}
          transition={{ duration: 0.2 }}
          className="w-full max-w-6xl h-[90vh] bg-[#14161f] border border-[#272b3c] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[#e2e8f0]"
        >
          {/* Top Bar / Breadcrumbs */}
          <div className="flex items-center justify-between px-6 py-3.5 border-b border-[#232736] bg-[#171923]">
            <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
              <span className="hover:text-white cursor-pointer transition-colors">
                {projectName}
              </span>
              <span>&gt;</span>
              <span className="hover:text-white cursor-pointer transition-colors">
                List
              </span>
              <span>&gt;</span>
              <span className="text-white font-medium truncate max-w-[280px]">
                {title}
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#94a3b8]">
              <button className="flex items-center gap-1.5 hover:text-white transition-colors px-2 py-1 rounded hover:bg-[#232736]">
                <Pin size={13} />
                Pin
              </button>
              <button className="flex items-center gap-1.5 hover:text-white transition-colors px-2 py-1 rounded hover:bg-[#232736]">
                <LinkIcon size={13} />
                Copy link
              </button>
              <button className="flex items-center gap-1.5 hover:text-white transition-colors px-2 py-1 rounded hover:bg-[#232736]">
                <Eye size={13} />
                Watch
              </button>
              <button className="p-1 hover:text-white rounded hover:bg-[#232736]">
                <MoreHorizontal size={15} />
              </button>
              <button
                onClick={onClose}
                className="p-1 hover:text-white rounded hover:bg-[#232736] text-[#94a3b8]"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Main Body Split (Left Editor & Properties, Right Activity/Comments) */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left Content Column */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 border-r border-[#232736]">
              {/* Task Title */}
              <div>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  onBlur={(e) => handleSaveTitle(e.target.value)}
                  className="w-full text-2xl font-extrabold text-white bg-transparent outline-none border-b border-transparent focus:border-[#3b82f6] pb-1 transition-colors"
                />
              </div>

              {/* Metadata Grid */}
              <div className="bg-[#1b1e2a] border border-[#272b3a] rounded-xl p-4 space-y-3.5 text-xs">
                {/* Status */}
                <div className="grid grid-cols-4 items-center">
                  <span className="text-[#94a3b8] font-medium flex items-center gap-1.5">
                    <CheckSquare size={13} /> Status
                  </span>
                  <div className="col-span-3">
                    <select
                      value={status}
                      onChange={(e) => handleStatusChange(e.target.value)}
                      className="bg-[#242838] border border-[#32374c] text-white px-3 py-1.5 rounded-lg outline-none cursor-pointer font-medium"
                    >
                      {STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Assignees */}
                <div className="grid grid-cols-4 items-center">
                  <span className="text-[#94a3b8] font-medium flex items-center gap-1.5">
                    <User size={13} /> Assignees
                  </span>
                  <div className="col-span-3 flex items-center gap-2">
                    <span className="bg-[#262b3d] border border-[#343a52] text-white px-2.5 py-1 rounded-full flex items-center gap-1.5 text-[11px] font-medium">
                      <span className="w-4 h-4 rounded-full bg-[#10b981] text-black text-[9px] font-bold flex items-center justify-center">
                        JB
                      </span>
                      {task.assigneeName || "Jenish Bhadani"}
                    </span>
                    <button className="w-6 h-6 rounded-full border border-dashed border-[#475569] hover:border-white text-[#94a3b8] hover:text-white flex items-center justify-center transition-colors">
                      <Plus size={12} />
                    </button>
                  </div>
                </div>

                {/* Dates */}
                <div className="grid grid-cols-4 items-center">
                  <span className="text-[#94a3b8] font-medium flex items-center gap-1.5">
                    <Calendar size={13} /> Dates
                  </span>
                  <div className="col-span-3 flex items-center gap-2">
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        onUpdate(task._id, { startDate: e.target.value });
                      }}
                      className="bg-[#242838] border border-[#32374c] text-white px-2.5 py-1 rounded-lg text-xs outline-none"
                    />
                    <span className="text-[#64748b]">&rarr;</span>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => {
                        setDueDate(e.target.value);
                        onUpdate(task._id, { dueDate: e.target.value });
                      }}
                      className="bg-[#242838] border border-[#32374c] text-white px-2.5 py-1 rounded-lg text-xs outline-none"
                    />
                  </div>
                </div>

                {/* Priority */}
                <div className="grid grid-cols-4 items-center">
                  <span className="text-[#94a3b8] font-medium flex items-center gap-1.5">
                    <Flag size={13} /> Priority
                  </span>
                  <div className="col-span-3">
                    <select
                      value={priority}
                      onChange={(e) => handlePriorityChange(e.target.value)}
                      className="bg-[#242838] border border-[#32374c] text-white px-3 py-1.5 rounded-lg outline-none cursor-pointer font-medium"
                    >
                      {PRIORITIES.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.icon} {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Tags */}
                <div className="grid grid-cols-4 items-center">
                  <span className="text-[#94a3b8] font-medium flex items-center gap-1.5">
                    <Tag size={13} /> Tags
                  </span>
                  <div className="col-span-3 flex flex-wrap items-center gap-1.5">
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="bg-[#2a2f44] text-[#cbd5e1] border border-[#38405c] px-2 py-0.5 rounded-md text-[11px] flex items-center gap-1"
                      >
                        {t}
                        <button
                          onClick={() => handleRemoveTag(t)}
                          className="text-[#94a3b8] hover:text-white"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                    {showTagInput ? (
                      <input
                        autoFocus
                        type="text"
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && handleAddTag()}
                        onBlur={handleAddTag}
                        placeholder="Tag..."
                        className="w-16 bg-[#242838] border border-[#3b82f6] text-white px-1.5 py-0.5 rounded text-xs outline-none"
                      />
                    ) : (
                      <button
                        onClick={() => setShowTagInput(true)}
                        className="w-5 h-5 rounded border border-dashed border-[#475569] text-[#94a3b8] hover:text-white flex items-center justify-center"
                      >
                        <Plus size={11} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Rich Text Editor Block */}
              <div className="bg-[#1b1e2a] border border-[#272b3a] rounded-xl p-4 space-y-3">
                {/* Editor Formatting Toolbar */}
                <div className="flex flex-wrap items-center gap-1 pb-3 border-b border-[#2a2e40] text-[#94a3b8]">
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Bold size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Italic size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Underline size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Strikethrough size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Code size={14} />
                  </button>
                  <div className="w-[1px] h-4 bg-[#2a2e40] mx-1" />
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <List size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <ListOrdered size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Heading1 size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Heading2 size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Heading3 size={14} />
                  </button>
                  <div className="w-[1px] h-4 bg-[#2a2e40] mx-1" />
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Quote size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <LinkIcon size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <ImageIcon size={14} />
                  </button>
                  <button className="p-1.5 hover:text-white hover:bg-[#252a3b] rounded">
                    <Paperclip size={14} />
                  </button>
                </div>

                {/* Editor Content Textarea */}
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  onBlur={() => onUpdate(task._id, { description })}
                  placeholder="This is a task. You can set a status, assign it to someone, add a due date, and leave comments. Try editing this task or create your own."
                  rows={5}
                  className="w-full bg-transparent text-sm text-[#cbd5e1] outline-none resize-y leading-relaxed placeholder-[#64748b]"
                />
              </div>

              {/* Subtasks Accordion */}
              <div className="border border-[#272b3a] rounded-xl overflow-hidden bg-[#181b26]">
                <button
                  onClick={() => setSubtasksOpen(!subtasksOpen)}
                  className="w-full flex items-center justify-between p-3.5 bg-[#1e2230] text-xs font-semibold text-white"
                >
                  <div className="flex items-center gap-2">
                    {subtasksOpen ? (
                      <ChevronDown size={14} />
                    ) : (
                      <ChevronRight size={14} />
                    )}
                    <CheckSquare size={14} className="text-[#10b981]" />
                    <span>Subtasks</span>
                    <span className="text-[#94a3b8] font-normal">
                      Split this work into smaller tasks.
                    </span>
                  </div>
                  <span className="bg-[#2b3145] text-[#cbd5e1] px-2 py-0.5 rounded-full text-[10px]">
                    {subtasks.filter((st) => st.completed).length} /{" "}
                    {subtasks.length}
                  </span>
                </button>

                {subtasksOpen && (
                  <div className="p-3.5 space-y-2">
                    {subtasks.map((st) => (
                      <div
                        key={st.id}
                        className="flex items-center gap-2.5 text-xs text-white"
                      >
                        <input
                          type="checkbox"
                          checked={st.completed}
                          onChange={() => handleToggleSubtask(st.id)}
                          className="w-4 h-4 rounded border-[#38405c] accent-[#10b981] bg-[#242838] cursor-pointer"
                        />
                        <span
                          className={
                            st.completed ? "line-through text-[#64748b]" : ""
                          }
                        >
                          {st.title}
                        </span>
                      </div>
                    ))}

                    <div className="flex items-center gap-2 pt-2">
                      <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(e) => setNewSubtaskTitle(e.target.value)}
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleAddSubtask()
                        }
                        placeholder="Add subtask..."
                        className="flex-1 bg-[#202434] border border-[#2d3348] text-xs text-white px-3 py-1.5 rounded-lg outline-none focus:border-[#10b981]"
                      />
                      <button
                        onClick={handleAddSubtask}
                        className="btn-clickup-green py-1 px-3 text-xs"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Dependencies Accordion */}
              <div className="border border-[#272b3a] rounded-xl overflow-hidden bg-[#181b26]">
                <div className="flex items-center justify-between p-3.5 bg-[#1e2230] text-xs font-semibold text-white">
                  <div className="flex items-center gap-2">
                    <ChevronRight size={14} />
                    <GitBranch size={14} className="text-[#3b82f6]" />
                    <span>Dependencies</span>
                    <span className="text-[#94a3b8] font-normal">
                      Link tasks that block or depend on this one.
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Side Activity & Comments Panel */}
            <div className="w-80 border-l border-[#232736] flex flex-col bg-[#161824]">
              {/* Activity Header */}
              <div className="p-4 border-b border-[#232736]">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8]">
                  Activity
                </h3>
              </div>

              {/* Activity Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {comments.length === 0 ? (
                  <p className="text-xs text-[#64748b] italic">
                    No activity yet.
                  </p>
                ) : (
                  comments.map((c) => (
                    <div
                      key={c.id}
                      className="bg-[#1c1f2e] border border-[#282d40] rounded-xl p-3 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[#94a3b8]">
                        <span className="font-semibold text-white">
                          {c.author}
                        </span>
                        <span className="text-[10px]">{c.createdAt}</span>
                      </div>
                      <p className="text-[#cbd5e1] leading-relaxed">{c.text}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Comment Box Input (Matching Image 3) */}
              <div className="p-4 border-t border-[#232736] bg-[#1a1c2a]">
                <div className="border border-[#2e344a] rounded-xl bg-[#202334] focus-within:border-[#10b981] transition-colors p-2.5 space-y-2">
                  <textarea
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      (e.preventDefault(), handleAddComment())
                    }
                    placeholder="Add a comment... Type '/' for commands"
                    rows={3}
                    className="w-full bg-transparent text-xs text-white outline-none resize-none placeholder-[#64748b]"
                  />
                  <div className="flex items-center justify-between pt-1 border-t border-[#2a2f44]">
                    <div className="flex items-center gap-1 text-[#94a3b8]">
                      <button className="p-1 hover:text-white rounded">
                        <Plus size={13} />
                      </button>
                      <button className="p-1 hover:text-white rounded">
                        <Smile size={13} />
                      </button>
                      <button className="p-1 hover:text-white rounded">
                        <Paperclip size={13} />
                      </button>
                      <button className="p-1 hover:text-white rounded">
                        <ImageIcon size={13} />
                      </button>
                      <button className="p-1 hover:text-white rounded">
                        <AtSign size={13} />
                      </button>
                    </div>
                    <button
                      onClick={handleAddComment}
                      disabled={!newCommentText.trim()}
                      className="btn-clickup-green py-1 px-2.5 text-[11px] disabled:opacity-50"
                    >
                      Comment <Send size={11} />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between mt-2 text-[10px] text-[#64748b]">
                  <span>
                    #1 &bull; Created{" "}
                    {new Date().toLocaleDateString("en", {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
