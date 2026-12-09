"use client";

import { useState, useEffect } from "react";
import { X, Mail, Copy, Check, UserPlus, Link2 } from "lucide-react";
import { inviteMemberAction } from "@/actions/workspace";

export function InviteMemberModal({
  workspaceId,
  isOpen,
  onClose,
}: {
  workspaceId: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member" | "guest">("member");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const res = await inviteMemberAction(workspaceId, email.trim(), role);
      const fullUrl = `${window.location.origin}/invite/${res.token}`;
      setInviteUrl(fullUrl);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to invite member");
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#141624] border border-[#272e42] rounded-2xl p-5 shadow-2xl space-y-4 text-white"
      >
        <div className="flex items-center justify-between border-b border-[#212739] pb-3">
          <div className="flex items-center gap-2">
            <UserPlus size={16} className="text-[#10b981]" />
            <h3 className="text-sm font-bold">Invite Team Members</h3>
          </div>
          <button onClick={onClose} className="text-[#94a3b8] hover:text-white p-1 rounded-lg">
            <X size={15} />
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/30 text-xs text-[#ef4444]">
            {error}
          </div>
        )}

        <form onSubmit={handleInvite} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">
              Email Address
            </label>
            <div className="flex items-center gap-2 px-3 py-2 bg-[#1a1e2d] border border-[#272f44] rounded-xl">
              <Mail size={14} className="text-[#64748b]" />
              <input
                type="email"
                required
                placeholder="colleague@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full text-xs bg-transparent outline-none text-white placeholder-[#64748b]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94a3b8] mb-1">
              Workspace Role
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as any)}
              className="w-full px-3 py-2 bg-[#1a1e2d] border border-[#272f44] rounded-xl text-xs text-white outline-none cursor-pointer"
            >
              <option value="member">Member — Can view & edit assigned spaces</option>
              <option value="admin">Admin — Can invite, create spaces & manage settings</option>
              <option value="guest">Guest — Restricted to specific spaces (view/edit only)</option>
            </select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-[#94a3b8] hover:text-white hover:bg-[#1f2436] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-1.5 text-xs bg-[#10b981] hover:bg-[#059669] text-white font-medium rounded-xl shadow-md transition-all disabled:opacity-50"
            >
              {loading ? "Inviting..." : "Send Invite"}
            </button>
          </div>
        </form>

        {inviteUrl && (
          <div className="pt-3 border-t border-[#212739] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#10b981]">
              <Link2 size={14} />
              <span>Invitation Link Generated</span>
            </div>
            <div className="flex items-center gap-2 p-2 bg-[#181c2a] border border-[#262c3e] rounded-xl">
              <input
                readOnly
                value={inviteUrl}
                className="w-full text-[11px] bg-transparent outline-none text-[#94a3b8] font-mono select-all"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(inviteUrl)}
                className="flex items-center gap-1 px-2.5 py-1 bg-[#10b981]/20 hover:bg-[#10b981]/30 text-[#10b981] text-xs font-semibold rounded-lg transition-colors shrink-0"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
