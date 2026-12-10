"use client";

import { useState, useRef, useEffect } from "react";
import { Star, Pencil, Trash2, MoreHorizontal, X, AlertTriangle } from "lucide-react";
import { toggleStarSpaceAction, renameSpaceAction, deleteSpaceAction } from "@/actions/space";
import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";

interface SpaceOptionsMenuProps {
  workspaceId: string;
  space: {
    _id: string;
    name: string;
    isStarred?: boolean;
    color?: string;
  };
  onUpdate?: () => void;
}

export function SpaceOptionsMenu({
  workspaceId,
  space,
  onUpdate,
}: SpaceOptionsMenuProps) {
  const router = useRouter();
  const { mutate } = useSWRConfig();

  const [menuOpen, setMenuOpen] = useState(false);
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  const [newName, setNewName] = useState(space.name);
  const [isStarred, setIsStarred] = useState(Boolean(space.isStarred));
  const [loading, setLoading] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsStarred(Boolean(space.isStarred));
    setNewName(space.name);
  }, [space.isStarred, space.name]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setRenameModalOpen(false);
        setDeleteModalOpen(false);
        setMenuOpen(false);
      }
    }
    if (renameModalOpen || deleteModalOpen || menuOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [renameModalOpen, deleteModalOpen, menuOpen]);

  const handleToggleStar = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    e?.preventDefault();
    const nextState = !isStarred;
    setIsStarred(nextState);
    setMenuOpen(false);
    try {
      await toggleStarSpaceAction(workspaceId, space._id);
      mutate(`/api/workspaces/${workspaceId}/spaces`);
      mutate(`/api/workspaces/${workspaceId}/spaces/${space._id}`);
      onUpdate?.();
    } catch {
      setIsStarred(!nextState);
    }
  };

  const handleRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || loading) return;
    setLoading(true);
    try {
      await renameSpaceAction(workspaceId, space._id, newName.trim());
      mutate(`/api/workspaces/${workspaceId}/spaces`);
      mutate(`/api/workspaces/${workspaceId}/spaces/${space._id}`);
      setRenameModalOpen(false);
      setMenuOpen(false);
      onUpdate?.();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await deleteSpaceAction(workspaceId, space._id);
      mutate(`/api/workspaces/${workspaceId}/spaces`);
      setDeleteModalOpen(false);
      setMenuOpen(false);
      onUpdate?.();
      router.push(`/${workspaceId}`);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative inline-flex items-center gap-0.5" ref={menuRef}>
      {/* Quick Star Icon Button */}
      <button
        type="button"
        onClick={handleToggleStar}
        title={isStarred ? "Unstar Project" : "Star Project"}
        className="p-1 rounded-md hover:bg-white/10 text-gray-400 hover:text-amber-400 transition-colors cursor-pointer"
      >
        <Star
          size={14}
          className={
            isStarred
              ? "fill-amber-400 text-amber-400 stroke-amber-400"
              : "text-gray-400 hover:text-amber-400"
          }
        />
      </button>

      {/* Options Menu Button (Three dots) */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setMenuOpen((prev) => !prev);
        }}
        title="Project Options"
        className="p-1 rounded-md hover:bg-white/10 text-gray-400 hover:text-white transition-colors cursor-pointer"
      >
        <MoreHorizontal size={14} />
      </button>

      {/* Options Dropdown Menu */}
      {menuOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full mt-1.5 w-48 rounded-xl p-1.5 shadow-2xl z-50 border text-xs space-y-0.5 animate-in fade-in"
          style={{
            backgroundColor: "var(--bg-card)",
            borderColor: "var(--border-color)",
            color: "var(--text-primary)",
          }}
        >
          {/* Star / Unstar Option */}
          <button
            type="button"
            onClick={handleToggleStar}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-left cursor-pointer"
          >
            <Star
              size={14}
              className={
                isStarred
                  ? "fill-amber-400 text-amber-400 stroke-amber-400"
                  : "text-gray-400"
              }
            />
            <span>{isStarred ? "Unstar Project" : "Star Project"}</span>
          </button>

          {/* Rename Option */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              setRenameModalOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors text-left cursor-pointer"
          >
            <Pencil size={14} className="text-blue-400" />
            <span>Rename Project</span>
          </button>

          {/* Divider */}
          <div className="my-1 border-t border-gray-700/50" />

          {/* Delete Option */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
              setDeleteModalOpen(true);
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-red-500/10 text-red-400 transition-colors text-left cursor-pointer"
          >
            <Trash2 size={14} className="text-red-400" />
            <span>Delete Project</span>
          </button>
        </div>
      )}

      {/* ── Rename Modal ── */}
      {renameModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setRenameModalOpen(false)}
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
            <div className="flex items-center justify-between border-b pb-3 border-gray-700/50">
              <div className="flex items-center gap-2">
                <Pencil size={16} className="text-blue-400" />
                <h3 className="text-sm font-bold">Rename Project</h3>
              </div>
              <button
                type="button"
                onClick={() => setRenameModalOpen(false)}
                className="text-gray-400 hover:text-white p-1 rounded-lg"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleRename} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1 text-gray-400 uppercase tracking-wider">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Enter project name..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-700 bg-black/30 text-xs text-white outline-none focus:border-emerald-500 transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRenameModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs text-gray-400 hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newName.trim() || loading}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-all cursor-pointer shadow-md"
                >
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4 text-white"
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-color)",
            }}
          >
            <div className="flex items-center gap-3 text-red-500">
              <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20">
                <AlertTriangle size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Delete Project?</h3>
                <p className="text-xs text-gray-400">This action cannot be undone.</p>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed bg-red-950/20 p-3 rounded-xl border border-red-900/30">
              Are you sure you want to delete <strong className="text-white">{space.name}</strong>? All associated tasks, lists, and data will be permanently removed.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium text-gray-400 hover:text-white transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={loading}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 transition-all cursor-pointer shadow-lg shadow-red-600/20"
              >
                {loading ? "Deleting..." : "Delete Project"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
