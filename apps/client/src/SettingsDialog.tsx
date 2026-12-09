import { Bell, Monitor, Moon, Settings, Sun, Users, X } from "lucide-react";
import { useState } from "react";
import type { User, Workspace, WorkspaceMember } from "./types";

export type ThemePreference = "system" | "light" | "dark";

export type NotificationPreferences = {
  taskAssignments: boolean;
  taskActivity: boolean;
  workspaceActivity: boolean;
};

type Props = {
  user: User;
  workspace: Workspace;
  members: WorkspaceMember[];
  theme: ThemePreference;
  notifications: NotificationPreferences;
  onThemeChange: (theme: ThemePreference) => void;
  onNotificationsChange: (preferences: NotificationPreferences) => void;
  onManageMembers: () => void;
  onClose: () => void;
};

type SettingsTab = "members" | "theme" | "notifications";

const themeChoices: { value: ThemePreference; label: string; description: string; Icon: typeof Monitor }[] = [
  { value: "system", label: "System", description: "Follow your device appearance.", Icon: Monitor },
  { value: "light", label: "Light", description: "Use a bright workspace.", Icon: Sun },
  { value: "dark", label: "Dark", description: "Use a dark workspace.", Icon: Moon },
];

const notificationChoices: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  { key: "taskAssignments", label: "Task assignments", description: "When a task is assigned to you." },
  { key: "taskActivity", label: "Task activity", description: "New tasks and comments in your workspace." },
  { key: "workspaceActivity", label: "Workspace activity", description: "Member joins, requests, and role changes." },
];

export default function SettingsDialog({
  user,
  workspace,
  members,
  theme,
  notifications,
  onThemeChange,
  onNotificationsChange,
  onManageMembers,
  onClose,
}: Props) {
  const [tab, setTab] = useState<SettingsTab>("members");

  return (
    <div className="modal-backdrop settings-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="workspace-modal settings-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header>
          <div>
            <span className="modal-icon"><Settings size={18} /></span>
            <div>
              <h2 id="settings-title">Settings</h2>
              <p>{user.name} · {workspace.name}</p>
            </div>
          </div>
          <button aria-label="Close settings" onClick={onClose}><X size={18} /></button>
        </header>

        <nav className="settings-tabs" role="tablist" aria-label="Settings">
          <button type="button" role="tab" aria-selected={tab === "members"} onClick={() => setTab("members")}><Users size={15} /> Members</button>
          <button type="button" role="tab" aria-selected={tab === "theme"} onClick={() => setTab("theme")}><Sun size={15} /> Theme</button>
          <button type="button" role="tab" aria-selected={tab === "notifications"} onClick={() => setTab("notifications")}><Bell size={15} /> Notifications</button>
        </nav>

        {tab === "members" && (
          <section className="settings-section" role="tabpanel">
            <div className="settings-section-heading">
              <div><strong>Workspace members</strong><small>{members.length} {members.length === 1 ? "person" : "people"} in {workspace.name}</small></div>
              <button type="button" className="settings-secondary-button" onClick={onManageMembers}>Manage members</button>
            </div>
            <div className="settings-member-list">
              {members.map((member) => (
                <div className="settings-member" key={member.id}>
                  {member.picture
                    ? <img className="user-avatar" src={member.picture} alt="" />
                    : <span className="user-avatar avatar-fallback">{member.name[0]?.toUpperCase()}</span>}
                  <span><strong>{member.name}{member.id === user.id ? " (you)" : ""}</strong><small>{member.email}</small></span>
                  <em>{member.role}</em>
                </div>
              ))}
              {!members.length && <p className="settings-empty">Loading workspace members…</p>}
            </div>
          </section>
        )}

        {tab === "theme" && (
          <section className="settings-section" role="tabpanel">
            <div className="settings-section-heading"><div><strong>Appearance</strong><small>Choose how TeamOrbit looks in this browser.</small></div></div>
            <div className="settings-choice-list">
              {themeChoices.map(({ value, label, description, Icon }) => (
                <label className="settings-choice" key={value}>
                  <Icon size={17} />
                  <span><strong>{label}</strong><small>{description}</small></span>
                  <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => onThemeChange(value)} />
                </label>
              ))}
            </div>
          </section>
        )}

        {tab === "notifications" && (
          <section className="settings-section" role="tabpanel">
            <div className="settings-section-heading"><div><strong>In-app notifications</strong><small>Choose which notifications appear in your inbox.</small></div></div>
            <div className="settings-choice-list">
              {notificationChoices.map(({ key, label, description }) => (
                <label className="settings-toggle-row" key={key}>
                  <span><strong>{label}</strong><small>{description}</small></span>
                  <input
                    type="checkbox"
                    checked={notifications[key]}
                    onChange={(event) => onNotificationsChange({ ...notifications, [key]: event.target.checked })}
                  />
                </label>
              ))}
            </div>
            <p className="settings-footnote">These preferences are saved only in this browser.</p>
          </section>
        )}
      </section>
    </div>
  );
}
