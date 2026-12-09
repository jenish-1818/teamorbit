"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Plus, Check, Building2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { createWorkspaceAction } from "@/actions/workspace";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Workspace {
  _id: string;
  name: string;
  slug?: string;
  logoUrl?: string;
  plan?: string;
}

export function WorkspaceSwitcher({ currentWorkspaceId }: { currentWorkspaceId?: string }) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [creating, setCreating] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data, mutate } = useSWR<any>("/api/workspaces", fetcher);
  const workspaces: Workspace[] = Array.isArray(data) ? data : (data?.workspaces || []);

  const currentWorkspace =
    workspaces.find((w) => w._id === currentWorkspaceId) || workspaces[0];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim() || creating) return;
    setCreating(true);
    try {
      const res = await createWorkspaceAction({ name: newWsName.trim() });
      setNewWsName("");
      setModalOpen(false);
      await mutate();
      router.push(`/${res.workspaceId}`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create workspace");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between gap-2 p-2 rounded-xl transition-all text-left cursor-pointer hover:opacity-90"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-color)",
          color: "var(--text-primary)",
        }}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-white text-xs shrink-0 shadow-sm"
            style={{ backgroundColor: "var(--accent-green)" }}
          >
            {currentWorkspace?.name ? currentWorkspace.name.charAt(0).toUpperCase() : <Building2 size={14} />}
          </div>
          <div className="overflow-hidden">
            <p
              className="text-xs font-semibold truncate"
              style={{ color: "var(--text-primary)" }}
            >
              {currentWorkspace?.name || "Select Workspace"}
            </p>
            <p className="text-[10px] truncate" style={{ color: "var(--text-muted)" }}>
              Workspace
            </p>
          </div>
        </div>
        <ChevronDown
          size={14}
          className={`shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
          style={{ color: "var(--text-muted)" }}
        />
      </button>

      {isOpen && (
        <div
          className="absolute left-0 top-full mt-1.5 w-60 rounded-xl shadow-2xl z-50 p-1.5 space-y-1 backdrop-blur-lg"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
            color: "var(--text-primary)",
          }}
        >
          <div
            className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Workspaces
          </div>

          <div className="max-h-52 overflow-y-auto space-y-0.5">
            {workspaces.map((w) => {
              const isSelected = w._id === currentWorkspace?._id;
              return (
                <Link
                  key={w._id}
                  href={`/${w._id}`}
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-between p-2 rounded-lg text-xs transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isSelected ? "var(--accent-green-bg)" : "transparent",
                    color: isSelected ? "var(--accent-green)" : "var(--text-primary)",
                    fontWeight: isSelected ? 600 : 400,
                  }}
                >
                  <div className="flex items-center gap-2 truncate">
                    <div
                      className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-semibold"
                      style={{
                        backgroundColor: "var(--bg-surface-hover)",
                        color: "var(--text-primary)",
                      }}
                    >
                      {w.name.charAt(0).toUpperCase()}
                    </div>
                    <span className="truncate">{w.name}</span>
                  </div>
                  {isSelected && (
                    <Check size={14} style={{ color: "var(--accent-green)" }} className="shrink-0" />
                  )}
                </Link>
              );
            })}
          </div>

          <div
            className="pt-1"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <button
              onClick={() => {
                setIsOpen(false);
                setModalOpen(true);
              }}
              className="w-full flex items-center gap-2 p-2 rounded-lg text-xs transition-colors cursor-pointer hover:opacity-85"
              style={{
                color: "var(--text-primary)",
              }}
            >
              <Plus size={14} style={{ color: "var(--accent-green)" }} />
              <span>Create New Workspace</span>
            </button>
          </div>
        </div>
      )}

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
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Create Workspace
            </h3>
            <form onSubmit={handleCreateWorkspace} className="space-y-3">
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Workspace Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Acme Corp, Design Team"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-xl text-xs hover:opacity-80 transition-colors cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-1.5 rounded-xl text-xs text-white font-medium shadow-md transition-all disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: "var(--accent-green)" }}
                >
                  {creating ? "Creating..." : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
