"use client";

import { use, useState } from "react";
import useSWR from "swr";
import {
  Bell,
  CheckCheck,
  Trash2,
  CheckCircle2,
  MessageSquare,
  UserPlus,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";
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

export default function NotificationsInboxPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = use(params);
  const [filter, setFilter] = useState<"all" | "unread" | "mentions">("all");

  const { data, mutate } = useSWR<{
    notifications: Notification[];
    totalUnread: number;
  }>("/api/me/notifications?limit=50", fetcher, {
    refreshInterval: 10000,
  });

  const notifications = data?.notifications || [];
  const unreadCount = data?.totalUnread || 0;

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

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.isRead;
    if (filter === "mentions") return n.triggerType.includes("mention");
    return true;
  });

  const getTriggerIcon = (trigger: string) => {
    if (trigger.includes("comment")) return <MessageSquare size={16} className="text-[#3b82f6]" />;
    if (trigger.includes("assigned")) return <CheckCircle2 size={16} className="text-[#10b981]" />;
    if (trigger.includes("invite")) return <UserPlus size={16} className="text-[#8b5cf6]" />;
    return <Bell size={16} className="text-[#eab308]" />;
  };

  return (
    <div
      className="p-8 max-w-4xl mx-auto space-y-6 select-none transition-colors duration-200"
      style={{ color: "var(--text-primary)" }}
    >
      {/* Top Header */}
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
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              Notifications Inbox
            </h1>
            {unreadCount > 0 && (
              <span
                className="text-xs px-2 py-0.5 rounded-full font-bold"
                style={{
                  backgroundColor: "var(--accent-green-bg)",
                  color: "var(--accent-green)",
                }}
              >
                {unreadCount} unread
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={markAllAsRead}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer hover:opacity-85"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <CheckCheck size={14} />
            <span>Mark all read</span>
          </button>
          <button
            onClick={clearAll}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-red-500 hover:text-red-400 border border-red-500/30 transition-all cursor-pointer"
            style={{
              backgroundColor: "rgba(239, 68, 68, 0.1)",
            }}
          >
            <Trash2 size={14} />
            <span>Clear all</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div
        className="flex items-center gap-2 pb-2 text-xs"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        {(["all", "unread", "mentions"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className="px-4 py-1.5 rounded-xl capitalize font-semibold transition-all cursor-pointer"
            style={{
              backgroundColor: filter === tab ? "var(--accent-green)" : "var(--bg-surface)",
              color: filter === tab ? "#ffffff" : "var(--text-muted)",
              border: `1px solid ${filter === tab ? "var(--accent-green)" : "var(--border-color)"}`,
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* List */}
      <div
        className="rounded-2xl overflow-hidden shadow-sm"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        {filtered.length === 0 ? (
          <div className="py-16 text-center space-y-2" style={{ color: "var(--text-muted)" }}>
            <Bell size={32} className="mx-auto opacity-50" />
            <p className="text-xs font-medium">No notifications in this view</p>
          </div>
        ) : (
          filtered.map((n) => (
            <div
              key={n._id}
              onClick={() => !n.isRead && markAsRead(n._id)}
              className="p-4 flex items-start gap-4 transition-colors cursor-pointer"
              style={{
                backgroundColor: n.isRead ? "transparent" : "var(--bg-surface)",
                borderBottom: "1px solid var(--border-subtle)",
                opacity: n.isRead ? 0.75 : 1,
              }}
            >
              <div
                className="p-2.5 rounded-xl shrink-0 mt-0.5"
                style={{ backgroundColor: "var(--bg-surface-hover)" }}
              >
                {getTriggerIcon(n.triggerType)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h3
                    className="text-xs"
                    style={{
                      color: "var(--text-primary)",
                      fontWeight: n.isRead ? 500 : 700,
                    }}
                  >
                    {n.title}
                  </h3>
                  <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </span>
                </div>
                {n.body && (
                  <p className="text-xs mt-1 line-clamp-2" style={{ color: "var(--text-secondary)" }}>
                    {n.body}
                  </p>
                )}
              </div>
              {!n.isRead && (
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 mt-2 shadow-sm"
                  style={{ backgroundColor: "var(--accent-green)" }}
                />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
