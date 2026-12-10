"use client";

import { use, useState, useEffect, useMemo } from "react";
import useSWR from "swr";
import {
  Users,
  UserPlus,
  Trash2,
  Shield,
  ArrowLeft,
  Mail,
  Search,
  Link as LinkIcon,
  Copy,
  Check,
  RotateCw,
  Clock,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { InviteMemberModal } from "@/components/workspace/InviteMemberModal";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Member {
  userId: string;
  email?: string;
  name?: string;
  role: "owner" | "admin" | "member" | "guest";
  status?: "active" | "invited";
  joinedAt?: string;
  inviteToken?: string;
  inviteExpiresAt?: string;
}

export default function WorkspaceMembersPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = use(params);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [copied, setCopied] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      setOrigin(window.location.origin);
    }
  }, []);

  const { data: rawMembers, mutate: mutateMembers } = useSWR<any>(
    `/api/workspaces/${workspaceId}/members`,
    fetcher
  );

  const { data: workspaceData, mutate: mutateWorkspace } = useSWR<any>(
    `/api/workspaces/${workspaceId}`,
    fetcher
  );

  const members: Member[] = useMemo(() => {
    if (!rawMembers) return [];
    return Array.isArray(rawMembers) ? rawMembers : rawMembers.members || [];
  }, [rawMembers]);

  // Active shareable invite link resolution
  const shareableCode = useMemo(() => {
    if (!workspaceData) return null;
    const activeLink = workspaceData.inviteLinks?.find((l: any) => l.isActive);
    return activeLink?.code || workspaceData.settings?.inviteLinkToken || null;
  }, [workspaceData]);

  const inviteUrl = shareableCode ? `${origin}/invite/${shareableCode}` : null;

  const handleCreateShareableLink = async () => {
    setGeneratingLink(true);
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/invite-link`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Failed to create invite link");
      await mutateWorkspace();
    } catch {
      alert("Error generating shareable invite link");
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleRevokeShareableLink = async () => {
    if (!confirm("Disable shareable invite link? Anyone with the old link won't be able to join.")) return;
    try {
      const res = await fetch(`/api/workspaces/${workspaceId}/invite-link`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to revoke invite link");
      await mutateWorkspace();
    } catch {
      alert("Error revoking invite link");
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRoleChange = async (targetId: string, newRole: string) => {
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/members/${encodeURIComponent(targetId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: newRole }),
        }
      );
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Failed to update role");
      } else {
        mutateMembers();
      }
    } catch {
      alert("Error updating role");
    }
  };

  const handleRemoveMember = async (targetId: string) => {
    if (!confirm(`Remove this member from the workspace?`)) return;
    try {
      const res = await fetch(
        `/api/workspaces/${workspaceId}/members/${encodeURIComponent(targetId)}`,
        {
          method: "DELETE",
        }
      );
      if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Failed to remove member");
      } else {
        mutateMembers();
      }
    } catch {
      alert("Error removing member");
    }
  };

  // Split into active and pending
  const activeMembers = members.filter((m) => !m.inviteToken && m.status !== "invited");
  const pendingInvites = members.filter((m) => Boolean(m.inviteToken) || m.status === "invited");

  const filteredMembers = activeMembers.filter((m) => {
    const term = searchQuery.toLowerCase();
    const matchesSearch =
      (m.name?.toLowerCase().includes(term) ?? false) ||
      (m.email?.toLowerCase().includes(term) ?? false) ||
      m.userId.toLowerCase().includes(term);
    const matchesRole = roleFilter === "all" || m.role.toLowerCase() === roleFilter.toLowerCase();
    return matchesSearch && matchesRole;
  });

  return (
    <div
      className="p-8 max-w-4xl mx-auto space-y-6 select-none transition-colors duration-200"
      style={{ color: "var(--text-primary)" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between pb-4"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        <div className="flex items-center gap-3">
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
              Workspace Members
            </h1>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              Manage collaborators, assign roles, and control workspace access
            </p>
          </div>
        </div>

        <button
          onClick={() => setInviteModalOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2 text-white text-xs font-semibold rounded-xl shadow-md transition-all cursor-pointer"
          style={{ backgroundColor: "var(--accent-green)" }}
        >
          <UserPlus size={15} />
          <span>Invite Member</span>
        </button>
      </div>

      {/* Shareable Invite Link Card */}
      <div
        className="rounded-2xl p-5 shadow-sm space-y-3"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LinkIcon size={16} style={{ color: "var(--accent-green)" }} />
            <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Shareable Invite Link
            </h2>
          </div>
          {inviteUrl && (
            <button
              onClick={handleRevokeShareableLink}
              className="text-[11px] text-[#ef4444] hover:underline cursor-pointer"
            >
              Disable Link
            </button>
          )}
        </div>

        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          Anyone with this link can sign in and join this workspace without needing a separate email invite.
        </p>

        {inviteUrl ? (
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              readOnly
              value={inviteUrl}
              className="flex-1 text-xs px-3.5 py-2 rounded-xl font-mono select-all outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
              }}
            />
            <button
              onClick={() => handleCopy(inviteUrl)}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl transition-all shrink-0 cursor-pointer"
              style={{
                backgroundColor: "var(--accent-green-bg)",
                border: "1px solid var(--accent-green)",
                color: "var(--accent-green)",
              }}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? "COPIED" : "COPY LINK"}</span>
            </button>
          </div>
        ) : (
          <div className="pt-1">
            <button
              onClick={handleCreateShareableLink}
              disabled={generatingLink}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all disabled:opacity-50 cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
              }}
            >
              <LinkIcon size={13} />
              <span>{generatingLink ? "Generating..." : "Enable Shareable Invite Link"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Active Members Section */}
      <div
        className="rounded-2xl p-5 shadow-sm space-y-4"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Active Members
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              {activeMembers.length} {activeMembers.length === 1 ? "person" : "people"} in this workspace
            </p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-2.5" style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email or user ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl text-xs outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
              }}
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 rounded-xl text-xs outline-none cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <option value="all">All roles</option>
            <option value="owner">Owner</option>
            <option value="admin">Admin</option>
            <option value="member">Member</option>
            <option value="guest">Guest</option>
          </select>
        </div>

        {/* Members Directory Table */}
        <div
          className="rounded-xl overflow-hidden"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div
            className="grid grid-cols-12 gap-4 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider"
            style={{
              backgroundColor: "var(--bg-surface-hover)",
              borderBottom: "1px solid var(--border-color)",
              color: "var(--text-muted)",
            }}
          >
            <div className="col-span-5">Member</div>
            <div className="col-span-3">Role</div>
            <div className="col-span-3">Joined</div>
            <div className="col-span-1 text-right">Action</div>
          </div>

          <div>
            {filteredMembers.map((member) => {
              const displayName = member.name || member.email || member.userId;
              const displaySub = member.email && member.email !== displayName ? member.email : null;

              return (
                <div
                  key={member.userId}
                  className="grid grid-cols-12 gap-4 px-4 py-3 items-center text-xs transition-colors hover:opacity-90"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  {/* Avatar + Info */}
                  <div className="col-span-5 flex items-center gap-2.5 overflow-hidden">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                      style={{ backgroundColor: "var(--accent-green)" }}
                    >
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="overflow-hidden">
                      <p className="font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                        {displayName}
                      </p>
                      {displaySub && (
                        <p className="text-[10px] truncate" style={{ color: "var(--text-muted)" }}>
                          {displaySub}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Role dropdown */}
                  <div className="col-span-3">
                    {member.role === "owner" ? (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md"
                        style={{
                          backgroundColor: "var(--accent-green-bg)",
                          border: "1px solid var(--accent-green)",
                          color: "var(--accent-green)",
                        }}
                      >
                        <Shield size={11} />
                        <span>Owner</span>
                      </span>
                    ) : (
                      <select
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.userId, e.target.value)}
                        className="px-2 py-1 rounded-lg text-xs outline-none cursor-pointer"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          border: "1px solid var(--border-color)",
                          color: "var(--text-primary)",
                        }}
                      >
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                        <option value="guest">Guest</option>
                      </select>
                    )}
                  </div>

                  {/* Joined date */}
                  <div className="col-span-3 text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {member.joinedAt
                      ? formatDistanceToNow(new Date(member.joinedAt), { addSuffix: true })
                      : "Active"}
                  </div>

                  {/* Remove action */}
                  <div className="col-span-1 text-right">
                    {member.role !== "owner" && (
                      <button
                        onClick={() => handleRemoveMember(member.userId)}
                        title="Remove member"
                        className="p-1.5 text-red-500 hover:text-red-400 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pending Invitations Section */}
      <div
        className="rounded-2xl p-5 shadow-sm space-y-4"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--text-primary)" }}>
            <Clock size={15} className="text-[#f59e0b]" />
            <span>Pending Invitations</span>
          </h2>
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
            {pendingInvites.length} pending
          </span>
        </div>

        {pendingInvites.length === 0 ? (
          <p className="text-xs py-2" style={{ color: "var(--text-muted)" }}>No pending invitations.</p>
        ) : (
          <div
            className="rounded-xl overflow-hidden"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
            }}
          >
            <div
              className="grid grid-cols-12 gap-4 px-4 py-2 text-[10px] font-bold uppercase tracking-wider"
              style={{
                backgroundColor: "var(--bg-surface-hover)",
                borderBottom: "1px solid var(--border-color)",
                color: "var(--text-muted)",
              }}
            >
              <div className="col-span-5">Invited Email / Identifier</div>
              <div className="col-span-3">Role</div>
              <div className="col-span-3">Status</div>
              <div className="col-span-1 text-right">Action</div>
            </div>

            <div>
              {pendingInvites.map((invite) => {
                const targetKey = invite.inviteToken || invite.userId || invite.email || "";
                const inviteLinkSingle = invite.inviteToken
                  ? `${origin}/invite/${invite.inviteToken}`
                  : null;

                return (
                  <div
                    key={targetKey}
                    className="grid grid-cols-12 gap-4 px-4 py-2.5 items-center text-xs"
                    style={{ borderBottom: "1px solid var(--border-subtle)" }}
                  >
                    <div className="col-span-5 flex items-center gap-2 overflow-hidden">
                      <Mail size={14} style={{ color: "var(--text-muted)" }} className="shrink-0" />
                      <span className="truncate font-medium" style={{ color: "var(--text-primary)" }}>
                        {invite.email || invite.userId}
                      </span>
                    </div>

                    <div className="col-span-3">
                      <span
                        className="text-[11px] px-2 py-0.5 rounded capitalize"
                        style={{
                          backgroundColor: "var(--bg-surface-hover)",
                          color: "var(--accent-green)",
                          border: "1px solid var(--border-color)",
                        }}
                      >
                        {invite.role}
                      </span>
                    </div>

                    <div className="col-span-3 flex items-center gap-2">
                      <span className="text-[11px] text-[#f59e0b] font-medium">
                        Pending Acceptance
                      </span>
                      {inviteLinkSingle && (
                        <button
                          onClick={() => handleCopy(inviteLinkSingle)}
                          title="Copy Invitation Link"
                          className="p-1 hover:opacity-80 cursor-pointer"
                          style={{ color: "var(--text-muted)" }}
                        >
                          <Copy size={12} />
                        </button>
                      )}
                    </div>

                    <div className="col-span-1 text-right">
                      <button
                        onClick={() => handleRemoveMember(targetKey)}
                        title="Revoke Invitation"
                        className="text-xs text-red-500 hover:text-red-400 p-1 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <InviteMemberModal
        workspaceId={workspaceId}
        isOpen={inviteModalOpen}
        onClose={() => {
          setInviteModalOpen(false);
          mutateMembers();
        }}
      />
    </div>
  );
}
