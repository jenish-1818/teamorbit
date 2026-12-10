"use client";

import { use } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import {
  LayoutGrid,
  List,
  Calendar,
  Flame,
  Lock,
  FolderKanban,
} from "lucide-react";

import { SpaceOptionsMenu } from "@/components/workspace/SpaceOptionsMenu";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SpaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ workspaceId: string; spaceId: string }>;
}) {
  const { workspaceId, spaceId } = use(params);
  const pathname = usePathname();

  const { data: space } = useSWR(`/api/workspaces/${workspaceId}/spaces/${spaceId}`, fetcher);

  const tabs = [
    { href: `/${workspaceId}/${spaceId}/board`, label: "Board", icon: LayoutGrid },
    { href: `/${workspaceId}/${spaceId}/list`, label: "List", icon: List },
    { href: `/${workspaceId}/${spaceId}/calendar`, label: "Calendar", icon: Calendar },
    { href: `/${workspaceId}/${spaceId}/sprint`, label: "Sprints", icon: Flame },
  ];

  return (
    <div className="flex flex-col flex-1 h-full select-none overflow-hidden">
      {/* Space Header Bar */}
      <div
        className="px-6 pt-5 pb-0 shrink-0 transition-colors duration-200"
        style={{
          backgroundColor: "var(--bg-header)",
          borderBottom: "1px solid var(--border-color)",
        }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shadow-md text-sm shrink-0"
              style={{ backgroundColor: space?.color || "#6366f1" }}
            >
              {space?.name ? space.name.charAt(0).toUpperCase() : <FolderKanban size={18} />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1
                  className="text-base font-bold tracking-tight"
                  style={{ color: "var(--text-primary)" }}
                >
                  {space?.name || "Space"}
                </h1>
                {space?.isPrivate && (
                  <span
                    className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded border"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-color)",
                      color: "var(--text-muted)",
                    }}
                  >
                    <Lock size={10} />
                    <span>Private</span>
                  </span>
                )}
              </div>
              {space?.description && (
                <p
                  className="text-[11px] truncate max-w-md"
                  style={{ color: "var(--text-muted)" }}
                >
                  {space.description}
                </p>
              )}
            </div>
          </div>

          {/* Project / Space Options (Star, Rename, Delete) */}
          {space && (
            <div
              className="flex items-center gap-2 px-2.5 py-1 rounded-xl border transition-colors"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-color)",
              }}
            >
              <SpaceOptionsMenu
                workspaceId={workspaceId}
                space={{
                  _id: spaceId,
                  name: space.name,
                  isStarred: space.isStarred,
                  color: space.color,
                }}
              />
            </div>
          )}
        </div>

        {/* View Mode Switcher Tabs */}
        <div className="flex items-center gap-1">
          {tabs.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link
                key={href}
                href={href}
                className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-t-xl transition-all border-b-2"
                style={{
                  color: isActive ? "var(--accent-green)" : "var(--text-secondary)",
                  borderBottomColor: isActive ? "var(--accent-green)" : "transparent",
                  backgroundColor: isActive ? "var(--bg-app)" : "transparent",
                }}
              >
                <Icon size={14} />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Main View Area */}
      <div
        className="flex-1 overflow-auto p-6 transition-colors duration-200"
        style={{
          backgroundColor: "var(--bg-app)",
          color: "var(--text-primary)",
        }}
      >
        {children}
      </div>
    </div>
  );
}
