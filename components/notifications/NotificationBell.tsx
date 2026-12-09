"use client";

import { useState, useRef, useEffect } from "react";
import { Bell, CheckCheck, Trash2, X, MessageSquare, CheckCircle2, UserPlus } from "lucide-react";
import useSWR from "swr";
import { formatDistanceToNow } from "date-fns";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Notification {
  _id: string;
  triggerType: string;
  title: string;
  body?: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const [isOpen, setIsOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread" | "mentions">("all");
  const drawerRef = useRef<HTMLDivElement>(null);

  const { data, mutate } = useSWR<{
    notifications: Notification[];
    totalUnread: number;
  }>("/api/me/notifications?limit=50", fetcher, {
    refreshInterval: 10000,
  });

  const notifications = data?.notifications || [];
  const unreadCount = data?.totalUnread || 0;

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const markAsRead = async (id: string) => {
    await fetch(`/api/me/notifications/${id}/read`, { method: "PATCH" });
    mutate();
  };

  const markAllAsRead = async () => {
    await fetch("/api/me/notifications/all/read", { method: "PATCH" });
    mutate();
  };

  const clearAll = async () => {
    await fetch("/api/me/notifications", { method: "DELETE" });
    mutate();
  };

  const filteredNotifications = notifications.filter((n) => {
    if (filter === "unread") return !n.isRead;
    if (filter === "mentions") return n.triggerType.includes("mention");
    return true;
  });

  const getTriggerIcon = (trigger: string) => {
    if (trigger.includes("comment")) return <MessageSquare size={14} className="text-[#3b82f6]" />;
    if (trigger.includes("assigned")) return <CheckCircle2 size={14} className="text-[#10b981]" />;
    if (trigger.includes("invite")) return <UserPlus size={14} className="text-[#8b5cf6]" />;
    return <Bell size={14} className="text-[#eab308]" />;
  };

  return (
    <div className="relative">
      <button
        id="notification-bell-btn"
        onClick={() => setIsOpen(!isOpen)}
        className="relative w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-color)",
          color: "var(--text-secondary)",
        }}
      >
        <Bell size={15} />
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full text-white text-[10px] font-bold flex items-center justify-center px-1 shadow-sm animate-pulse"
            style={{ backgroundColor: "var(--accent-green)" }}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          ref={drawerRef}
          className="fixed right-4 top-16 w-96 max-h-[80vh] rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden backdrop-blur-xl animate-in fade-in slide-in-from-top-2"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
            color: "var(--text-primary)",
          }}
        >
          {/* Drawer Header */}
          <div
            className="flex items-center justify-between p-3.5"
            style={{
              borderBottom: "1px solid var(--border-color)",
              backgroundColor: "var(--bg-surface)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold" style={{ color: "var(--text-primary)" }}>
                Notifications
              </span>
              {unreadCount > 0 && (
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-full font-semibold"
                  style={{
                    backgroundColor: "var(--accent-green-bg)",
                    color: "var(--accent-green)",
                  }}
                >
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={markAllAsRead}
                title="Mark all as read"
                className="p-1.5 rounded-lg transition-colors text-xs hover:opacity-80 cursor-pointer"
                style={{ color: "var(--text-muted)" }}
              >
                <CheckCheck size={14} />
              </button>
              <button
                onClick={clearAll}
                title="Clear all"
                className="p-1.5 rounded-lg transition-colors text-xs hover:opacity-80 cursor-pointer"
                style={{ color: "var(--text-muted)" }}
              >
                <Trash2 size={14} />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg transition-colors text-xs hover:opacity-80 cursor-pointer"
                style={{ color: "var(--text-muted)" }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Tab Filter */}
          <div
            className="flex items-center gap-1 p-2 text-xs"
            style={{
              borderBottom: "1px solid var(--border-subtle)",
              backgroundColor: "var(--bg-surface-hover)",
            }}
          >
            {(["all", "unread", "mentions"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className="px-3 py-1 rounded-lg capitalize transition-colors cursor-pointer"
                style={{
                  backgroundColor: filter === tab ? "var(--accent-green-bg)" : "transparent",
                  color: filter === tab ? "var(--accent-green)" : "var(--text-muted)",
                  fontWeight: filter === tab ? 600 : 500,
                }}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto max-h-[55vh]">
            {filteredNotifications.length === 0 ? (
              <div
                className="p-8 text-center text-xs"
                style={{ color: "var(--text-muted)" }}
              >
                No notifications found
              </div>
            ) : (
              filteredNotifications.map((n) => (
                <div
                  key={n._id}
                  onClick={() => !n.isRead && markAsRead(n._id)}
                  className="p-3 text-xs transition-colors flex items-start gap-2.5 cursor-pointer"
                  style={{
                    backgroundColor: n.isRead ? "transparent" : "var(--bg-surface)",
                    borderBottom: "1px solid var(--border-subtle)",
                    opacity: n.isRead ? 0.75 : 1,
                  }}
                >
                  <div
                    className="p-1.5 rounded-lg shrink-0 mt-0.5"
                    style={{ backgroundColor: "var(--bg-surface-hover)" }}
                  >
                    {getTriggerIcon(n.triggerType)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className="leading-snug"
                      style={{
                        color: "var(--text-primary)",
                        fontWeight: n.isRead ? 500 : 700,
                      }}
                    >
                      {n.title}
                    </p>
                    {n.body && (
                      <p
                        className="text-[11px] mt-0.5 truncate"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        {n.body}
                      </p>
                    )}
                    <span
                      className="text-[10px] mt-1 block"
                      style={{ color: "var(--text-muted)" }}
                    >
                      {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  {!n.isRead && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0 mt-1.5"
                      style={{ backgroundColor: "var(--accent-green)" }}
                    />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
