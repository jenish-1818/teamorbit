import { useState } from "react";
import { Shield, UserRound, X } from "lucide-react";
import { api } from "./api";
import Dropdown from "./Dropdown";
import type { User, Workspace, WorkspaceMember } from "./types";

type Props = {
  workspace: Workspace;
  user: User;
  role: WorkspaceMember["role"];
  members: WorkspaceMember[];
  onClose: () => void;
  onMembersChange: (members: WorkspaceMember[]) => void;
  onError: (message: string) => void;
};

const roleNames: Record<WorkspaceMember["role"], string> = {
  admin: "Admin",
  member: "Member",
  viewer: "Viewer",
};

export default function WorkspacePeopleDialog({
  workspace,
  user,
  role,
  members,
  onClose,
  onMembersChange,
  onError,
}: Props) {
  const [busyMember, setBusyMember] = useState("");
  const canAssignRoles = role === "admin" || role === "member";
  const canRemoveMembers = role === "admin";

  async function refreshMembers() {
    const updated = await api.workspaceMembers(workspace._id);
    onMembersChange(updated);
  }

  async function updateRole(member: WorkspaceMember, nextRole: WorkspaceMember["role"]) {
    setBusyMember(member.id);
    try {
      await api.updateMemberRole(workspace._id, member.id, nextRole);
      await refreshMembers();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not update this member's role.");
    } finally {
      setBusyMember("");
    }
  }

  async function removeMember(member: WorkspaceMember) {
    if (!window.confirm(`Remove ${member.name} from ${workspace.name}?`)) return;
    setBusyMember(member.id);
    try {
      await api.removeMember(workspace._id, member.id);
      await refreshMembers();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not remove this member.");
    } finally {
      setBusyMember("");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="workspace-modal people-modal" role="dialog" aria-modal="true" aria-labelledby="people-title">
        <header>
          <div><span className="modal-icon"><UserRound size={18} /></span><div><h2 id="people-title">Workspace people</h2><p>{workspace.name} · {members.length} {members.length === 1 ? "person" : "people"}</p></div></div>
          <button aria-label="Close people dialog" onClick={onClose}><X size={18} /></button>
        </header>
        <div className="people-list">
          {members.map((member) => {
            const isSelf = member.id === user.id;
            const isOwner = member.id === workspace.owner;
            return (
              <div className="people-row" key={member.id}>
                {member.picture
                  ? <img className="user-avatar" src={member.picture} alt="" />
                  : <span className="user-avatar avatar-fallback">{member.name[0]?.toUpperCase()}</span>}
                <span className="people-identity"><strong>{member.name}{isSelf ? " (you)" : ""}</strong><small>{member.email}</small></span>
                {canAssignRoles && !isSelf && !isOwner ? (
                  <Dropdown
                    ariaLabel={`Role for ${member.name}`}
                    value={member.role}
                    className="people-role-dropdown"
                    disabled={busyMember === member.id}
                    onChange={(value) => void updateRole(member, value as WorkspaceMember["role"])}
                    options={Object.entries(roleNames).map(([value, label]) => ({ value, label }))}
                  />
                ) : <span className="people-role"><Shield size={13} />{roleNames[member.role]}</span>}
                {canRemoveMembers && !isSelf && !isOwner && (
                  <button className="people-remove" disabled={busyMember === member.id} onClick={() => void removeMember(member)}>Remove</button>
                )}
              </div>
            );
          })}
        </div>
        <p className="people-note">
          {role === "admin"
            ? "Admins can invite and remove people. Admins and Members can assign roles."
            : role === "member"
              ? "Members can assign roles. Request additions from a workspace Admin."
              : "Viewers can view workspace information and request additions from an Admin."}
        </p>
      </section>
    </div>
  );
}
