import { useEffect, useState } from "react";
import { Bell, CheckCheck, List as ListIcon, MessageCircle, UserRound, UserPlus, X } from "lucide-react";
import { api } from "./api";
import Dropdown from "./Dropdown";
import type { NotificationPreferences } from "./SettingsDialog";
import type { AppNotification } from "./types";

type Props = {
  unreadCount: number;
  onUnreadCountChange: (count: number) => void;
  onOpenTask: (workspaceId: string, projectId: string, taskId: string) => Promise<void>;
  onMembersChange: () => void;
  onError: (message: string) => void;
  preferences: NotificationPreferences;
};

function enabledByPreferences(notification: AppNotification, preferences: NotificationPreferences) {
  if (notification.type === "assigned") return preferences.taskAssignments;
  if (notification.type === "task_created" || notification.type === "comment") return preferences.taskActivity;
  return preferences.workspaceActivity;
}

export default function NotificationCenter({ unreadCount, onUnreadCountChange, onOpenTask, onMembersChange, onError, preferences }: Props) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reviewRoles, setReviewRoles] = useState<Record<string, "admin" | "member" | "viewer">>({});
  const [inviteLinks, setInviteLinks] = useState<Record<string, string>>({});
  const [busyRequest, setBusyRequest] = useState("");

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const result = await api.notifications();
        if (!active) return;
        setNotifications(result.notifications);
        onUnreadCountChange(result.notifications.filter((item) => !item.readAt && enabledByPreferences(item, preferences)).length);
      } catch (reason) {
        if (active) onError(reason instanceof Error ? reason.message : "Could not load notifications.");
      }
    }

    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [onError, onUnreadCountChange, preferences]);

  const visibleNotifications = notifications.filter((notification) => enabledByPreferences(notification, preferences));

  async function openNotification(notification: AppNotification) {
    try {
      if (!notification.readAt) {
        await api.markNotificationRead(notification._id);
        setNotifications((current) => current.map((item) =>
          item._id === notification._id ? { ...item, readAt: new Date().toISOString() } : item,
        ));
        onUnreadCountChange(Math.max(0, unreadCount - 1));
      }
      setOpen(false);
      if (notification.task) {
        await onOpenTask(notification.workspace, notification.task.project, notification.task._id);
      }
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not open this notification.");
    }
  }

  async function markAllRead() {
    try {
      await api.markAllNotificationsRead();
      const readAt = new Date().toISOString();
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || readAt })));
      onUnreadCountChange(0);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not mark notifications as read.");
    }
  }

  async function reviewRequest(notification: AppNotification, action: "accept" | "reject") {
    const request = notification.memberRequest;
    if (!request) return;
    setBusyRequest(request._id);
    try {
      const result = await api.reviewMemberRequest(
        request._id,
        action,
        action === "accept" ? reviewRoles[request._id] || request.role || "member" : undefined,
      );
      setNotifications((current) => current.map((item) => item._id === notification._id
        ? {
            ...item,
            canReview: false,
            readAt: new Date().toISOString(),
            memberRequest: item.memberRequest ? {
              ...item.memberRequest,
              status: result.request.status as "approved" | "rejected",
              role: result.request.role as "admin" | "member" | "viewer",
              memberId: result.request.memberId,
              inviteRequired: result.request.inviteRequired,
            } : null,
          }
        : item));
      onUnreadCountChange(Math.max(0, unreadCount - (notification.readAt ? 0 : 1)));
      if (result.inviteUrl) setInviteLinks((current) => ({ ...current, [request._id]: result.inviteUrl! }));
      if (result.memberAdded) onMembersChange();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : `Could not ${action} this request.`);
    } finally {
      setBusyRequest("");
    }
  }

  async function createRequestInvite(requestId: string) {
    setBusyRequest(requestId);
    try {
      const result = await api.createMemberRequestInvitation(requestId);
      setInviteLinks((current) => ({ ...current, [requestId]: result.url }));
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not create an invite link.");
    } finally {
      setBusyRequest("");
    }
  }

  async function copyRequestInvite(requestId: string) {
    const url = inviteLinks[requestId];
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Could not copy the invite link.");
    }
  }

  return (
    <div className="notification-center">
      <button
        className="notification-trigger"
        title="Notifications"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Bell size={16} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && (
        <section className="notification-popover" aria-label="Notifications">
          <header>
            <div><strong>Notifications</strong><small>{unreadCount ? `${unreadCount} unread` : "You're all caught up"}</small></div>
            <div>
              {unreadCount > 0 && <button title="Mark all as read" onClick={markAllRead}><CheckCheck size={16} /></button>}
              <button title="Close notifications" onClick={() => setOpen(false)}><X size={16} /></button>
            </div>
          </header>
          <div className="notification-list">
            {visibleNotifications.length ? visibleNotifications.map((notification) => {
              const Icon = notification.type === "comment"
                ? MessageCircle
                : notification.type === "task_created"
                  ? ListIcon
                  : ["joined", "member_request"].includes(notification.type)
                    ? UserPlus
                    : UserRound;
              const request = notification.memberRequest;
              const requestBusy = Boolean(request && busyRequest === request._id);
              return (
                <div
                  className={`notification-item ${notification.readAt ? "" : "unread"}`}
                  key={notification._id}
                >
                  <span className="notification-icon"><Icon size={16} /></span>
                  <span className="notification-copy">
                    <button className="notification-open" onClick={() => void openNotification(notification)}>
                      <strong>{notification.message}</strong>
                      <time>{new Date(notification.createdAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>
                      {notification.task && <small>{notification.task.name}</small>}
                    </button>
                    {request && notification.canReview && request.status === "pending" && (
                      <>
                        <small className="request-details">
                          Requested by {request.requestedBy?.name || "a workspace member"}
                          {request.reason ? ` · ${request.reason}` : ""}
                        </small>
                        <label className="request-role">Add as
                          <Dropdown
                            ariaLabel={`Role for ${request.name || request.email}`}
                            className="request-role-dropdown"
                            value={reviewRoles[request._id] || "member"}
                            disabled={requestBusy}
                            onChange={(value) => setReviewRoles((current) => ({ ...current, [request._id]: value as "admin" | "member" | "viewer" }))}
                            options={[{ value: "admin", label: "Admin" }, { value: "member", label: "Member" }, { value: "viewer", label: "Viewer" }]}
                          />
                        </label>
                        <div className="request-actions">
                          <button disabled={requestBusy} onClick={() => void reviewRequest(notification, "accept")}>{requestBusy ? "Working…" : "Accept"}</button>
                          <button disabled={requestBusy} onClick={() => void reviewRequest(notification, "reject")}>Reject</button>
                        </div>
                      </>
                    )}
                    {request?.status === "approved" && request.inviteRequired && notification.type === "member_request" && (
                      <div className="request-invite">
                        {inviteLinks[request._id]
                          ? <button onClick={() => void copyRequestInvite(request._id)}>Copy invite link</button>
                          : <button disabled={requestBusy} onClick={() => void createRequestInvite(request._id)}>{requestBusy ? "Creating…" : "Create invite link"}</button>}
                        {inviteLinks[request._id] && <small>Link is bound to {request.email} and can be used once.</small>}
                      </div>
                    )}
                    {request?.status === "approved" && !request.inviteRequired && notification.type === "member_request" && <small className="request-details">Added as {request.role}.</small>}
                  </span>
                  {!notification.readAt && <i aria-label="Unread" />}
                </div>
              );
            }) : <p className="notification-empty">No notifications in the categories you have enabled.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
