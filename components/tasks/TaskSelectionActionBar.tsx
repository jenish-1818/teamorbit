"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Disc,
  User,
  Calendar,
  Tag,
  FolderInput,
  Copy,
  CopyPlus,
  Trash2,
  MoreHorizontal,
  Check,
  Sparkles,
  Layers,
  Clock,
} from "lucide-react";
import { format, addDays } from "date-fns";

export interface TaskSelectionActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  onUpdateStatus?: (statusId: string) => Promise<void> | void;
  onUpdateAssignee?: (assigneeName: string) => Promise<void> | void;
  onUpdateDueDate?: (dateStr: string) => Promise<void> | void;
  onAddTag?: (tag: string) => Promise<void> | void;
  onDuplicate?: () => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
  onCopy?: () => void;
  members?: Array<{ id?: string; userId?: string; name?: string; email?: string }>;
}

const STATUSES = [
  { id: "todo", name: "To Do", color: "#94a3b8" },
  { id: "in_progress", name: "In Progress", color: "#3b82f6" },
  { id: "review", name: "Review", color: "#f59e0b" },
  { id: "done", name: "Done", color: "#10b981" },
];

const PRESET_TAGS = ["Feature", "Bug", "Frontend", "Backend", "Design", "Urgent", "Enhancement"];

export function TaskSelectionActionBar({
  selectedCount,
  onClearSelection,
  onUpdateStatus,
  onUpdateAssignee,
  onUpdateDueDate,
  onAddTag,
  onDuplicate,
  onDelete,
  onCopy,
  members = [],
}: TaskSelectionActionBarProps) {
  const [activeMenu, setActiveMenu] = useState<
    "status" | "assignee" | "dates" | "tags" | "more" | null
  >(null);
  const [copied, setCopied] = useState(false);
  const [customTag, setCustomTag] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (selectedCount === 0) return null;

  const handleCopyClick = () => {
    if (onCopy) onCopy();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      <motion.div
        ref={menuRef}
        initial={{ y: 80, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 80, opacity: 0, scale: 0.95 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="fixed bottom-7 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center select-none"
      >
        {/* Dropdown Popover */}
        <AnimatePresence>
          {activeMenu && (
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className="mb-2 w-64 bg-[#181920] border border-white/10 rounded-2xl shadow-2xl p-2.5 text-white text-xs backdrop-blur-xl"
            >
              {/* Status Popover */}
              {activeMenu === "status" && (
                <div className="space-y-1">
                  <div className="px-2 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Change Status
                  </div>
                  {STATUSES.map((st) => (
                    <button
                      key={st.id}
                      onClick={async () => {
                        if (onUpdateStatus) await onUpdateStatus(st.id);
                        setActiveMenu(null);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-left"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: st.color }}
                      />
                      <span className="font-medium text-gray-200">{st.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Assignee Popover */}
              {activeMenu === "assignee" && (
                <div className="space-y-1">
                  <div className="px-2 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Assign To
                  </div>
                  {members.length > 0 ? (
                    members.map((m, idx) => {
                      const displayName = m.name || m.email || m.userId || m.id || "Member";
                      const initial = displayName.charAt(0).toUpperCase();
                      return (
                        <button
                          key={m.id || m.userId || m.email || idx}
                          onClick={async () => {
                            if (onUpdateAssignee) await onUpdateAssignee(displayName);
                            setActiveMenu(null);
                          }}
                          className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-left"
                        >
                          <div className="w-5 h-5 rounded-full bg-purple-600/30 text-purple-300 font-bold flex items-center justify-center text-[10px]">
                            {initial}
                          </div>
                          <span className="truncate text-gray-200">{displayName}</span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-2 text-center text-gray-400 text-xs">
                      No team members found
                    </div>
                  )}
                </div>
              )}

              {/* Dates Popover */}
              {activeMenu === "dates" && (
                <div className="space-y-1.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Set Due Date
                  </div>
                  <button
                    onClick={async () => {
                      if (onUpdateDueDate) await onUpdateDueDate(new Date().toISOString());
                      setActiveMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-left text-gray-200"
                  >
                    <Clock size={14} className="text-emerald-400" />
                    <span>Today</span>
                    <span className="ml-auto text-[10px] text-gray-400">
                      {format(new Date(), "MMM d")}
                    </span>
                  </button>
                  <button
                    onClick={async () => {
                      if (onUpdateDueDate)
                        await onUpdateDueDate(addDays(new Date(), 1).toISOString());
                      setActiveMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-left text-gray-200"
                  >
                    <Calendar size={14} className="text-blue-400" />
                    <span>Tomorrow</span>
                    <span className="ml-auto text-[10px] text-gray-400">
                      {format(addDays(new Date(), 1), "MMM d")}
                    </span>
                  </button>
                  <button
                    onClick={async () => {
                      if (onUpdateDueDate)
                        await onUpdateDueDate(addDays(new Date(), 7).toISOString());
                      setActiveMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-left text-gray-200"
                  >
                    <Calendar size={14} className="text-purple-400" />
                    <span>Next Week</span>
                    <span className="ml-auto text-[10px] text-gray-400">
                      {format(addDays(new Date(), 7), "MMM d")}
                    </span>
                  </button>
                  <div className="pt-1 border-t border-white/10">
                    <input
                      type="date"
                      onChange={async (e) => {
                        if (e.target.value && onUpdateDueDate) {
                          await onUpdateDueDate(new Date(e.target.value).toISOString());
                          setActiveMenu(null);
                        }
                      }}
                      className="w-full px-2 py-1.5 bg-[#232530] border border-white/10 rounded-lg text-xs text-white outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Tags Popover */}
              {activeMenu === "tags" && (
                <div className="space-y-2">
                  <div className="px-2 py-0.5 text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Add Tag
                  </div>
                  <div className="flex flex-wrap gap-1 px-1">
                    {PRESET_TAGS.map((t) => (
                      <button
                        key={t}
                        onClick={async () => {
                          if (onAddTag) await onAddTag(t);
                          setActiveMenu(null);
                        }}
                        className="px-2 py-1 bg-white/5 hover:bg-purple-600/30 hover:border-purple-500/50 border border-white/10 rounded-lg text-[11px] text-gray-200 transition-colors"
                      >
                        #{t}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-1 pt-1 border-t border-white/10">
                    <input
                      type="text"
                      placeholder="Custom tag..."
                      value={customTag}
                      onChange={(e) => setCustomTag(e.target.value)}
                      onKeyDown={async (e) => {
                        if (e.key === "Enter" && customTag.trim()) {
                          if (onAddTag) await onAddTag(customTag.trim());
                          setCustomTag("");
                          setActiveMenu(null);
                        }
                      }}
                      className="flex-1 px-2 py-1 bg-[#232530] border border-white/10 rounded-lg text-xs text-white outline-none"
                    />
                    <button
                      onClick={async () => {
                        if (customTag.trim() && onAddTag) {
                          await onAddTag(customTag.trim());
                          setCustomTag("");
                          setActiveMenu(null);
                        }
                      }}
                      className="px-2.5 py-1 bg-purple-600 hover:bg-purple-500 rounded-lg text-xs font-semibold text-white transition-colors"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              {/* More Popover */}
              {activeMenu === "more" && (
                <div className="space-y-1">
                  <button
                    onClick={() => {
                      if (onDuplicate) onDuplicate();
                      setActiveMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors text-left text-gray-200"
                  >
                    <CopyPlus size={14} />
                    <span>Duplicate Selected</span>
                  </button>
                  <button
                    onClick={() => {
                      if (onDelete) onDelete();
                      setActiveMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-500/20 text-red-400 transition-colors text-left"
                  >
                    <Trash2 size={14} />
                    <span>Delete Selected</span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Floating Capsule Toolbar */}
        <div className="bg-[#181920] border border-white/15 rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.6)] px-2.5 py-2 flex items-center gap-1 sm:gap-2 text-white text-xs backdrop-blur-2xl">
          {/* 1 Task selected pill */}
          <div className="bg-[#2a2c38] hover:bg-[#343746] border border-white/10 text-white font-semibold px-3 py-1.5 rounded-xl flex items-center gap-2 shadow-inner transition-colors">
            <span>
              {selectedCount} {selectedCount === 1 ? "Task selected" : "Tasks selected"}
            </span>
            <button
              onClick={onClearSelection}
              className="p-0.5 hover:bg-white/20 rounded-md transition-colors text-gray-300 hover:text-white"
              title="Clear selection"
            >
              <X size={13} />
            </button>
          </div>

          <div className="h-4 w-[1px] bg-white/15 mx-0.5 hidden sm:block" />

          {/* Status */}
          <button
            onClick={() => setActiveMenu(activeMenu === "status" ? null : "status")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-all font-medium ${
              activeMenu === "status"
                ? "bg-purple-600 text-white shadow-sm"
                : "text-gray-300 hover:text-white hover:bg-white/10"
            }`}
          >
            <Disc size={14} className={activeMenu === "status" ? "text-white" : "text-purple-400"} />
            <span className="hidden sm:inline">Status</span>
          </button>

          {/* Assignees */}
          <button
            onClick={() => setActiveMenu(activeMenu === "assignee" ? null : "assignee")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-all font-medium ${
              activeMenu === "assignee"
                ? "bg-purple-600 text-white shadow-sm"
                : "text-gray-300 hover:text-white hover:bg-white/10"
            }`}
          >
            <User size={14} className={activeMenu === "assignee" ? "text-white" : "text-blue-400"} />
            <span className="hidden sm:inline">Assignees</span>
          </button>

          {/* Dates */}
          <button
            onClick={() => setActiveMenu(activeMenu === "dates" ? null : "dates")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-all font-medium ${
              activeMenu === "dates"
                ? "bg-purple-600 text-white shadow-sm"
                : "text-gray-300 hover:text-white hover:bg-white/10"
            }`}
          >
            <Calendar
              size={14}
              className={activeMenu === "dates" ? "text-white" : "text-amber-400"}
            />
            <span className="hidden sm:inline">Dates</span>
          </button>

          {/* Custom Fields */}
          <button
            onClick={() => {}}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-gray-400 hover:text-gray-200 hover:bg-white/10 transition-colors font-medium hidden md:flex opacity-80"
          >
            <Layers size={14} />
            <span>Custom Fields</span>
          </button>

          {/* Tags */}
          <button
            onClick={() => setActiveMenu(activeMenu === "tags" ? null : "tags")}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl transition-all font-medium ${
              activeMenu === "tags"
                ? "bg-purple-600 text-white shadow-sm"
                : "text-gray-300 hover:text-white hover:bg-white/10"
            }`}
          >
            <Tag size={14} className={activeMenu === "tags" ? "text-white" : "text-pink-400"} />
            <span className="hidden sm:inline">Tags</span>
          </button>

          {/* Move/Add */}
          <button
            onClick={() => {}}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-gray-400 hover:text-gray-200 hover:bg-white/10 transition-colors font-medium hidden lg:flex opacity-80"
          >
            <FolderInput size={14} />
            <span>Move/Add</span>
          </button>

          {/* Copy */}
          <button
            onClick={handleCopyClick}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-colors font-medium"
            title="Copy tasks"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            <span className="hidden sm:inline">{copied ? "Copied!" : "Copy"}</span>
          </button>

          {/* Duplicate Icon */}
          <button
            onClick={onDuplicate}
            className="p-2 rounded-xl text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
            title="Duplicate selected"
          >
            <CopyPlus size={15} />
          </button>

          {/* Trash Icon (Red) */}
          <button
            onClick={onDelete}
            className="p-2 rounded-xl text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-colors"
            title="Delete selected"
          >
            <Trash2 size={15} />
          </button>

          {/* More (...) */}
          <button
            onClick={() => setActiveMenu(activeMenu === "more" ? null : "more")}
            className={`flex items-center gap-1 px-2 py-1.5 rounded-xl transition-colors font-medium ${
              activeMenu === "more"
                ? "bg-white/20 text-white"
                : "text-gray-400 hover:text-white hover:bg-white/10"
            }`}
          >
            <MoreHorizontal size={15} />
            <span className="hidden sm:inline">More</span>
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
