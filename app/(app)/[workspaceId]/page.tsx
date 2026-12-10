import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  workspacesCol,
  spacesCol,
  tasksCol,
  sprintsCol,
  activityLogsCol,
} from "@/lib/db/collections";
import {
  Building2,
  FolderKanban,
  CheckCircle2,
  Clock,
  Flame,
  Users,
  Plus,
  ArrowRight,
  Shield,
  Activity,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default async function WorkspaceOverviewPage({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { workspaceId } = await params;
  const wsCol = await workspacesCol();
  const workspace = await wsCol.findOne({ _id: workspaceId });
  if (!workspace) redirect("/");

  // Fetch summary stats
  const [spCol, tCol, sprCol, actCol] = await Promise.all([
    spacesCol(),
    tasksCol(),
    sprintsCol(),
    activityLogsCol(),
  ]);

  const [spaces, tasks, sprints, recentActivities] = await Promise.all([
    spCol.find({ workspaceId, isArchived: false }).toArray(),
    tCol.find({ workspaceId, isArchived: false }).toArray(),
    sprCol.find({ workspaceId }).toArray(),
    actCol.find({ workspaceId }).sort({ createdAt: -1 }).limit(10).toArray(),
  ]);

  const openTasks = tasks.filter((t) => t.statusId !== "done");
  const completedTasks = tasks.filter((t) => t.statusId === "done");
  const activeSprints = sprints.filter((s) => s.status === "active");

  const userMember = workspace.members.find((m) => m.userId === session.user.id);
  const isOwnerOrAdmin = userMember?.role === "owner" || userMember?.role === "admin";

  return (
    <div
      className="p-8 max-w-7xl mx-auto space-y-8 select-none transition-colors duration-200"
      style={{ color: "var(--text-primary)" }}
    >
      {/* Workspace Header */}
      <div
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6"
        style={{ borderBottom: "1px solid var(--border-color)" }}
      >
        <div className="flex items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white text-2xl font-bold shadow-lg shrink-0"
            style={{ backgroundColor: "var(--accent-green)" }}
          >
            {workspace.name.charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-extrabold tracking-tight" style={{ color: "var(--text-primary)" }}>
                {workspace.name}
              </h1>
            </div>
            <p className="text-xs mt-1 flex items-center gap-3" style={{ color: "var(--text-muted)" }}>
              <span>{workspace.members.length} members</span>
              <span>•</span>
              <span className="capitalize">Your role: {userMember?.role || "member"}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href={`/${workspaceId}/settings/members`}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all hover:opacity-85"
            style={{
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <Users size={14} />
            <span>Manage Team</span>
          </Link>
          {isOwnerOrAdmin && (
            <Link
              href={`/${workspaceId}/settings`}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all hover:opacity-85"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-color)",
                color: "var(--text-primary)",
              }}
            >
              <Shield size={14} />
              <span>Settings</span>
            </Link>
          )}
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          className="p-4 rounded-2xl flex items-center gap-3.5 shadow-sm"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div className="p-3 rounded-xl bg-[#6366f1]/15 text-[#6366f1]">
            <FolderKanban size={20} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Spaces
            </p>
            <p className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {spaces.length}
            </p>
          </div>
        </div>

        <div
          className="p-4 rounded-2xl flex items-center gap-3.5 shadow-sm"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div className="p-3 rounded-xl bg-[#f59e0b]/15 text-[#f59e0b]">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Open Tasks
            </p>
            <p className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {openTasks.length}
            </p>
          </div>
        </div>

        <div
          className="p-4 rounded-2xl flex items-center gap-3.5 shadow-sm"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div
            className="p-3 rounded-xl"
            style={{
              backgroundColor: "var(--accent-green-bg)",
              color: "var(--accent-green)",
            }}
          >
            <CheckCircle2 size={20} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Completed Tasks
            </p>
            <p className="text-xl font-bold" style={{ color: "var(--accent-green)" }}>
              {completedTasks.length}
            </p>
          </div>
        </div>

        <div
          className="p-4 rounded-2xl flex items-center gap-3.5 shadow-sm"
          style={{
            backgroundColor: "var(--bg-card)",
            border: "1px solid var(--border-color)",
          }}
        >
          <div className="p-3 rounded-xl bg-[#ec4899]/15 text-[#ec4899]">
            <Flame size={20} />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
              Active Sprints
            </p>
            <p className="text-xl font-bold" style={{ color: "var(--text-primary)" }}>
              {activeSprints.length}
            </p>
          </div>
        </div>
      </div>

      {/* Spaces & Activity Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Spaces Directory */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
              Spaces ({spaces.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {spaces.map((space) => {
              const spaceTasks = tasks.filter((t) => t.spaceId === space._id);
              const spaceOpen = spaceTasks.filter((t) => t.statusId !== "done").length;

              return (
                <div
                  key={space._id}
                  className="p-4 rounded-2xl shadow-sm transition-all space-y-3 group"
                  style={{
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-color)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-white shadow-sm"
                        style={{ backgroundColor: space.color || "var(--accent-green)" }}
                      >
                        {space.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h3 className="text-xs font-bold transition-colors" style={{ color: "var(--text-primary)" }}>
                          {space.name}
                        </h3>
                        <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                          {spaceOpen} active {spaceOpen === 1 ? "task" : "tasks"}
                        </p>
                      </div>
                    </div>

                    {space.isPrivate && (
                      <span
                        className="text-[9px] px-1.5 py-0.5 rounded font-semibold"
                        style={{
                          backgroundColor: "var(--bg-surface)",
                          color: "var(--text-muted)",
                        }}
                      >
                        Private
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center gap-2 pt-2 text-xs"
                    style={{ borderTop: "1px solid var(--border-subtle)" }}
                  >
                    <Link
                      href={`/${workspaceId}/${space._id}/board`}
                      className="flex-1 py-1.5 text-center rounded-lg font-medium text-[11px] transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Board
                    </Link>
                    <Link
                      href={`/${workspaceId}/${space._id}/list`}
                      className="flex-1 py-1.5 text-center rounded-lg font-medium text-[11px] transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      List
                    </Link>
                    <Link
                      href={`/${workspaceId}/${space._id}/sprint`}
                      className="flex-1 py-1.5 text-center rounded-lg font-medium text-[11px] transition-colors hover:opacity-85"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      Sprints
                    </Link>
                  </div>
                </div>
              );
            })}

            {spaces.length === 0 && (
              <div
                className="sm:col-span-2 p-10 text-center rounded-2xl text-xs space-y-2"
                style={{
                  backgroundColor: "var(--bg-card)",
                  border: "1px solid var(--border-color)",
                  color: "var(--text-muted)",
                }}
              >
                <FolderKanban size={32} className="mx-auto text-[#3b82f6] opacity-60" />
                <p className="font-semibold" style={{ color: "var(--text-primary)" }}>No spaces found</p>
                <p>Create your first space from the sidebar to organize your projects!</p>
              </div>
            )}
          </div>
        </div>

        {/* Activity Stream */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Activity size={16} style={{ color: "var(--accent-green)" }} />
            <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
              Recent Activity
            </h2>
          </div>

          <div
            className="rounded-2xl overflow-hidden shadow-sm"
            style={{
              backgroundColor: "var(--bg-card)",
              border: "1px solid var(--border-color)",
            }}
          >
            {recentActivities.length === 0 ? (
              <p className="p-8 text-center text-xs" style={{ color: "var(--text-muted)" }}>
                No activity recorded yet
              </p>
            ) : (
              recentActivities.map((act) => (
                <div
                  key={act._id}
                  className="p-3 text-xs space-y-0.5"
                  style={{ borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold capitalize" style={{ color: "var(--text-primary)" }}>
                      {act.trigger.replace(/_/g, " ")}
                    </span>
                    <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {formatDistanceToNow(new Date(act.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-[11px] truncate" style={{ color: "var(--text-secondary)" }}>
                    {act.entityType} #{act.entityId.slice(-4)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
