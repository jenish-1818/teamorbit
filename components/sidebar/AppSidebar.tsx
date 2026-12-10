"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  Inbox,
  CheckSquare,
  Calendar,
  Users,
  Settings,
  ChevronLeft,
  ChevronRight,
  Plus,
  LogOut,
  FolderKanban,
  Star,
  ChevronDown,
  List,
  LayoutGrid,
  Flame,
  Lock,
  Palette,
} from "lucide-react";
import { signOut, useSession } from "@/lib/auth-client";
import useSWR from "swr";
import { WorkspaceSwitcher } from "@/components/workspace/WorkspaceSwitcher";
import { CustomizeModal } from "@/components/theme/CustomizeModal";
import { SpaceOptionsMenu } from "@/components/workspace/SpaceOptionsMenu";
import { createSpaceAction } from "@/actions/space";
import { createWorkspaceAction } from "@/actions/workspace";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Space {
  _id: string;
  name: string;
  color?: string;
  isPrivate?: boolean;
  isStarred?: boolean;
}

interface Workspace {
  _id: string;
  name: string;
}

export function AppSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [newSpaceOpen, setNewSpaceOpen] = useState(false);
  const [spaceName, setSpaceName] = useState("");
  const [spaceColor, setSpaceColor] = useState("#6366f1");
  const [isPrivate, setIsPrivate] = useState(false);
  const [creatingSpace, setCreatingSpace] = useState(false);

  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();

  // Determine current workspace ID from URL or fetch default
  const segments = pathname.split("/").filter(Boolean);
  const { data: wsData, mutate: mutateWorkspaces } = useSWR<any>("/api/workspaces", fetcher);
  const workspaces: Workspace[] = Array.isArray(wsData)
    ? wsData
    : (wsData?.workspaces || []);

  // If first segment is a workspace ID in workspaces list
  const currentWorkspace =
    workspaces.find((w) => w._id === segments[0]) || workspaces[0];
  const workspaceId = currentWorkspace?._id;

  // Fetch spaces for the current workspace
  const { data: spacesData, mutate: mutateSpaces } = useSWR<Space[]>(
    workspaceId ? `/api/workspaces/${workspaceId}/spaces` : null,
    fetcher
  );
  const spaces = spacesData || [];

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spaceName.trim() || creatingSpace) return;
    setCreatingSpace(true);
    try {
      let activeWsId = workspaceId;
      if (!activeWsId) {
        if (workspaces.length > 0) {
          activeWsId = workspaces[0]._id;
        } else {
          // Provision workspace on the fly if needed
          const wsRes = await createWorkspaceAction({ name: "My Workspace" });
          activeWsId = wsRes.workspaceId;
          await mutateWorkspaces();
        }
      }

      const res = await createSpaceAction({
        workspaceId: activeWsId,
        name: spaceName.trim(),
        color: spaceColor,
        isPrivate,
      });

      setSpaceName("");
      setNewSpaceOpen(false);
      await mutateSpaces();
      router.push(`/${activeWsId}/${res.spaceId}/board`);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to create space");
    } finally {
      setCreatingSpace(false);
    }
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 64 : 240 }}
      transition={{ type: "spring", stiffness: 300, damping: 30 }}
      className="relative flex flex-col h-full shrink-0 z-20 select-none transition-colors duration-200"
      style={{
        backgroundColor: "var(--bg-sidebar)",
        color: "var(--text-secondary)",
        borderRight: "1px solid var(--border-color)",
      }}
    >
      {/* Toggle button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        id="sidebar-toggle-btn"
        className="absolute -right-3 top-5 z-30 w-6 h-6 rounded-full flex items-center justify-center shadow-md transition-all cursor-pointer"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-color)",
          color: "var(--text-muted)",
        }}
      >
        {collapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />}
      </button>

      {/* Header Logo (Strictly keeping TeamOrbit logo) */}
      <div
        className="flex items-center justify-between px-3.5 py-4"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        <Link href={workspaceId ? `/${workspaceId}` : "/dashboard"} className="flex items-center gap-2 overflow-hidden">
          <Star size={14} className="text-[#eab308] shrink-0" />
          <Image
            src="/logo-green.png"
            alt="TeamOrbit Logo"
            width={24}
            height={18}
            className="h-5 w-auto object-contain shrink-0"
          />
          <AnimatePresence>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                className="text-sm font-bold tracking-tight truncate"
                style={{ color: "var(--text-primary)" }}
              >
                TeamOrbit
              </motion.span>
            )}
          </AnimatePresence>
        </Link>
      </div>

      {/* Workspace Switcher */}
      {!collapsed && (
        <div
          className="p-2.5"
          style={{ borderBottom: "1px solid var(--border-subtle)" }}
        >
          <WorkspaceSwitcher currentWorkspaceId={workspaceId} />
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
        <Link
          href={workspaceId ? `/${workspaceId}` : "/dashboard"}
          className={`clickup-sidebar-item ${
            pathname === `/${workspaceId}` || pathname === "/dashboard" ? "active" : ""
          }`}
        >
          <LayoutDashboard size={16} className="shrink-0" style={{ color: "var(--text-muted)" }} />
          {!collapsed && <span className="truncate">Overview</span>}
        </Link>

        <Link
          href={workspaceId ? `/${workspaceId}/notifications` : "/inbox"}
          className={`clickup-sidebar-item ${
            pathname.includes("/notifications") || pathname === "/inbox" ? "active" : ""
          }`}
        >
          <Inbox size={16} className="shrink-0" style={{ color: "var(--text-muted)" }} />
          {!collapsed && <span className="truncate">Inbox</span>}
        </Link>

        {/* SPACES Section */}
        {!collapsed && (
          <div className="pt-4 pb-1">
            <div className="flex items-center justify-between px-2 mb-2">
              <span
                className="text-[10px] font-extrabold uppercase tracking-widest"
                style={{ color: "var(--text-muted)" }}
              >
                SPACES
              </span>
              <button
                id="new-space-btn"
                onClick={() => setNewSpaceOpen(true)}
                title="Create Space"
                className="w-5 h-5 rounded flex items-center justify-center transition-colors hover:opacity-80"
                style={{ color: "var(--text-muted)" }}
              >
                <Plus size={13} />
              </button>
            </div>

            {spaces.map((space) => {
              const spaceUrl = `/${workspaceId}/${space._id}`;
              const spaceActive = pathname.startsWith(spaceUrl);

              return (
                <div key={space._id} className="space-y-0.5">
                  <div className="flex items-center justify-between group/space rounded-lg pr-1 hover:bg-[#1c202e]/60 transition-colors">
                    <Link
                      href={`${spaceUrl}/board`}
                      className={`clickup-sidebar-item flex-1 min-w-0 ${spaceActive ? "active" : ""}`}
                    >
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: space.color || "var(--accent-green)" }}
                      />
                      <span className="truncate text-xs font-semibold">{space.name}</span>
                      {space.isStarred && (
                        <Star size={11} className="shrink-0 fill-amber-400 text-amber-400 ml-1" />
                      )}
                      {space.isPrivate && (
                        <Lock size={10} className="shrink-0 ml-1" style={{ color: "var(--text-muted)" }} />
                      )}
                    </Link>
                    <SpaceOptionsMenu
                      workspaceId={workspaceId}
                      space={space}
                      onUpdate={() => mutateSpaces()}
                    />
                  </div>

                  {/* Sub-links (Board, List, Calendar, Sprints) */}
                  {spaceActive && (
                    <div className="pl-5 space-y-0.5 text-xs">
                      <Link
                        href={`${spaceUrl}/board`}
                        className={`clickup-sidebar-item py-1.5 text-xs ${
                          pathname.endsWith("/board") ? "active" : ""
                        }`}
                      >
                        <LayoutGrid size={13} className="shrink-0" />
                        <span>Board</span>
                      </Link>
                      <Link
                        href={`${spaceUrl}/list`}
                        className={`clickup-sidebar-item py-1.5 text-xs ${
                          pathname.endsWith("/list") ? "active" : ""
                        }`}
                      >
                        <List size={13} className="shrink-0" />
                        <span>List</span>
                      </Link>
                      <Link
                        href={`${spaceUrl}/calendar`}
                        className={`clickup-sidebar-item py-1.5 text-xs ${
                          pathname.endsWith("/calendar") ? "active" : ""
                        }`}
                      >
                        <Calendar size={13} className="shrink-0" />
                        <span>Calendar</span>
                      </Link>
                      <Link
                        href={`${spaceUrl}/sprint`}
                        className={`clickup-sidebar-item py-1.5 text-xs ${
                          pathname.endsWith("/sprint") ? "active" : ""
                        }`}
                      >
                        <Flame size={13} className="shrink-0 text-[#f59e0b]" />
                        <span>Sprints</span>
                      </Link>
                    </div>
                  )}
                </div>
              );
            })}

            {spaces.length === 0 && (
              <div className="px-3 py-2 space-y-1">
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>No spaces yet</p>
                <button
                  type="button"
                  onClick={() => setNewSpaceOpen(true)}
                  className="flex items-center gap-1.5 text-xs font-medium transition-colors"
                  style={{ color: "var(--accent-green)" }}
                >
                  <Plus size={12} />
                  <span>Create a Space</span>
                </button>
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Bottom Settings & User */}
      <div
        className="p-2.5 space-y-1"
        style={{ borderTop: "1px solid var(--border-color)" }}
      >
        <button
          type="button"
          onClick={() => setCustomizeOpen(true)}
          className="clickup-sidebar-item w-full text-left text-xs cursor-pointer"
        >
          <Palette size={16} className="shrink-0" style={{ color: "var(--accent-green)" }} />
          {!collapsed && <span>Theme & Appearance</span>}
        </button>

        <Link
          href={workspaceId ? `/${workspaceId}/settings/members` : "/settings/members"}
          className="clickup-sidebar-item text-xs"
        >
          <Users size={16} className="shrink-0" style={{ color: "var(--text-muted)" }} />
          {!collapsed && <span>Members</span>}
        </Link>

        <Link
          href={workspaceId ? `/${workspaceId}/settings` : "/settings/theme"}
          className="clickup-sidebar-item text-xs"
        >
          <Settings size={16} className="shrink-0" style={{ color: "var(--text-muted)" }} />
          {!collapsed && <span>Settings</span>}
        </Link>

        <button
          onClick={() =>
            signOut({
              fetchOptions: {
                onSuccess: () => {
                  window.location.href = "/login";
                },
              },
            })
          }
          className="clickup-sidebar-item w-full text-left text-red-500 hover:text-red-400 text-xs cursor-pointer"
        >
          <LogOut size={16} className="shrink-0" />
          {!collapsed && <span>Sign Out</span>}
        </button>

        {!collapsed && session?.user && (
          <div
            className="flex items-center gap-2.5 mt-2 px-2 py-2 pt-2"
            style={{ borderTop: "1px solid var(--border-subtle)" }}
          >
            <div
              className="w-7 h-7 rounded-full text-white text-[10px] font-bold flex items-center justify-center shrink-0"
              style={{ backgroundColor: "var(--accent-green)" }}
            >
              {session.user.name
                ? session.user.name.slice(0, 2).toUpperCase()
                : session.user.email.slice(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                {session.user.name || session.user.email}
              </p>
              <p className="text-[10px] truncate" style={{ color: "var(--text-muted)" }}>{session.user.email}</p>
            </div>
          </div>
        )}
      </div>

      {/* New Space Modal */}
      {newSpaceOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          onClick={() => setNewSpaceOpen(false)}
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
            <h3 className="text-sm font-bold">Create New Space</h3>
            <form onSubmit={handleCreateSpace} className="space-y-3">
              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Space Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Frontend, Mobile App, Marketing"
                  value={spaceName}
                  onChange={(e) => setSpaceName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs outline-none"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-color)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>

              <div>
                <label
                  className="block text-xs font-medium mb-1"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Color
                </label>
                <div className="flex items-center gap-2">
                  {["#6366f1", "#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6"].map(
                    (c) => (
                      <button
                        type="button"
                        key={c}
                        onClick={() => setSpaceColor(c)}
                        className={`w-6 h-6 rounded-full transition-transform cursor-pointer ${
                          spaceColor === c ? "scale-125 ring-2 ring-offset-1" : ""
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    )
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="space-is-private"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="rounded cursor-pointer"
                />
                <label
                  htmlFor="space-is-private"
                  className="text-xs cursor-pointer"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Make this space private (invite-only)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewSpaceOpen(false)}
                  className="px-3 py-1.5 text-xs hover:opacity-80 cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingSpace}
                  className="px-4 py-1.5 text-white text-xs font-semibold rounded-xl shadow-md transition-all disabled:opacity-50 cursor-pointer"
                  style={{ backgroundColor: "var(--accent-green)" }}
                >
                  {creatingSpace ? "Creating..." : "Create Space"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Customize Theme Modal */}
      <CustomizeModal
        isOpen={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
      />
    </motion.aside>
  );
}
