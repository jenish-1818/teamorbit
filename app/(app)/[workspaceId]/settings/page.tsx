"use client";

import { use, useState, useEffect } from "react";
import useSWR from "swr";
import { useRouter } from "next/navigation";
import { Building2, Shield, Trash2, ArrowLeft, Save } from "lucide-react";
import Link from "next/link";
import { updateWorkspaceAction, deleteWorkspaceAction } from "@/actions/workspace";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function WorkspaceSettingsPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = use(params);
  const router = useRouter();

  const { data: workspace, mutate } = useSWR(`/api/workspaces/${workspaceId}`, fetcher);

  const [name, setName] = useState("");
  const [sprintDuration, setSprintDuration] = useState(2);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (workspace) {
      setName(workspace.name || "");
      setSprintDuration(workspace.settings?.defaultSprintDurationWeeks || 2);
    }
  }, [workspace]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setMessage(null);
    try {
      await updateWorkspaceAction(workspaceId, {
        name: name.trim(),
        settings: { defaultSprintDurationWeeks: Number(sprintDuration) },
      });
      setMessage("Settings saved successfully");
      mutate();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update settings");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (
      !confirm(
        "Are you absolutely sure? This will delete the workspace, all spaces, tasks, and members."
      )
    )
      return;
    setDeleting(true);
    try {
      await deleteWorkspaceAction(workspaceId);
      router.push("/");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete workspace");
      setDeleting(false);
    }
  };

  return (
    <div
      className="p-8 max-w-3xl mx-auto space-y-8 select-none transition-colors duration-200"
      style={{ color: "var(--text-primary)" }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 pb-4"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        <Link
          href={`/${workspaceId}`}
          className="p-2 rounded-xl transition-colors cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
            color: "var(--text-muted)",
          }}
        >
          <ArrowLeft size={16} />
        </Link>
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
            Workspace Settings
          </h1>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Manage general settings and preferences
          </p>
        </div>
      </div>

      {message && (
        <div
          className="p-3 rounded-xl text-xs"
          style={{
            backgroundColor: "var(--accent-green-bg)",
            border: "1px solid var(--accent-green)",
            color: "var(--accent-green)",
          }}
        >
          {message}
        </div>
      )}

      {/* General Settings Form */}
      <form
        onSubmit={handleSave}
        className="p-6 rounded-2xl space-y-5 shadow-sm"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
          <Building2 size={16} style={{ color: "var(--accent-green)" }} />
          <span>General Information</span>
        </h2>

        <div>
          <label
            className="block text-xs font-medium mb-1.5"
            style={{ color: "var(--text-secondary)" }}
          >
            Workspace Name
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl text-xs outline-none"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          />
        </div>

        <div>
          <label
            className="block text-xs font-medium mb-1.5"
            style={{ color: "var(--text-secondary)" }}
          >
            Default Sprint Duration (weeks)
          </label>
          <select
            value={sprintDuration}
            onChange={(e) => setSprintDuration(Number(e.target.value))}
            className="w-full px-3.5 py-2.5 rounded-xl text-xs outline-none cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <option value={1}>1 Week</option>
            <option value={2}>2 Weeks</option>
            <option value={3}>3 Weeks</option>
            <option value={4}>4 Weeks</option>
          </select>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 text-white text-xs font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer"
            style={{ backgroundColor: "var(--accent-green)" }}
          >
            <Save size={14} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>

      {/* Danger Zone */}
      <div
        className="p-6 rounded-2xl space-y-4 shadow-sm"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid rgba(239, 68, 68, 0.3)",
        }}
      >
        <div className="flex items-center gap-2 text-[#ef4444]">
          <Trash2 size={16} />
          <h2 className="text-sm font-bold">Danger Zone</h2>
        </div>
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Permanently delete this workspace and all its spaces, tasks, attachments, and sprints.
          This action cannot be undone.
        </p>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="px-4 py-2 bg-[#ef4444]/15 hover:bg-[#ef4444] text-[#ef4444] hover:text-white border border-[#ef4444]/40 text-xs font-semibold rounded-xl transition-all disabled:opacity-50 cursor-pointer"
        >
          {deleting ? "Deleting..." : "Delete Workspace"}
        </button>
      </div>
    </div>
  );
}
