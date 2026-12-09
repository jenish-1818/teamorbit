"use client";

import { motion } from "framer-motion";
import useSWR from "swr";
import Link from "next/link";
import {
  CheckSquare,
  Clock,
  AlertCircle,
  TrendingUp,
  Plus,
  ArrowRight,
  FolderKanban,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const STAT_COLORS = [
  { bg: "#f0f7f2", icon: "#4a7c59" },
  { bg: "#eff6ff", icon: "#3b82f6" },
  { bg: "#fefce8", icon: "#d97706" },
  { bg: "#fff1f2", icon: "#e11d48" },
];

export default function DashboardPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { data: wsData } = useSWR<any>("/api/workspaces", fetcher);
  const workspaces = Array.isArray(wsData) ? wsData : (wsData?.workspaces || []);

  useEffect(() => {
    if (wsData && workspaces.length > 0) {
      router.replace(`/${workspaces[0]._id}`);
    } else if (wsData && workspaces.length === 0) {
      // No workspaces — redirect to root which handles onboarding
      router.replace("/");
    }
  }, [wsData, workspaces, router]);

  const { data: projects } = useSWR("/api/projects", fetcher);
  const { data: tasks } = useSWR("/api/tasks", fetcher);

  const stats = [
    {
      label: "Total Tasks",
      value: tasks?.length || 0,
      icon: CheckSquare,
      change: "+12% this week",
    },
    {
      label: "In Progress",
      value:
        tasks?.filter((t: { status: string }) => t.status === "in-progress")
          .length || 0,
      icon: Clock,
      change: "Active now",
    },
    {
      label: "Due Today",
      value:
        tasks?.filter((t: { dueDate: string }) => {
          if (!t.dueDate) return false;
          const d = new Date(t.dueDate);
          const today = new Date();
          return d.toDateString() === today.toDateString();
        }).length || 0,
      icon: AlertCircle,
      change: "Needs attention",
    },
    {
      label: "Completed",
      value:
        tasks?.filter((t: { status: string }) => t.status === "done").length ||
        0,
      icon: TrendingUp,
      change: "This month",
    },
  ];

  const recentTasks = tasks?.slice(0, 5) || [];

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="text-2xl font-bold text-gray-900">
          Good {getGreeting()},{" "}
          <span style={{ color: "#4a7c59" }}>
            {session?.user?.name?.split(" ")[0] || "there"} 👋
          </span>
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Here&apos;s what&apos;s happening with your projects today.
        </p>
      </motion.div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: i * 0.08 }}
            className="bg-white rounded-2xl p-5 border"
            style={{
              borderColor: "var(--color-border)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
              style={{ backgroundColor: STAT_COLORS[i].bg }}
            >
              <stat.icon size={20} style={{ color: STAT_COLORS[i].icon }} />
            </div>
            <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
            <p className="text-sm font-medium text-gray-600 mt-0.5">
              {stat.label}
            </p>
            <p className="text-xs text-gray-400 mt-1">{stat.change}</p>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Tasks */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className="lg:col-span-2 bg-white rounded-2xl border p-6"
          style={{
            borderColor: "var(--color-border)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-gray-900">Recent Tasks</h2>
            <button
              id="view-all-tasks-btn"
              className="text-xs font-medium flex items-center gap-1 hover:underline"
              style={{ color: "#4a7c59" }}
            >
              View all <ArrowRight size={12} />
            </button>
          </div>

          {recentTasks.length === 0 ? (
            <div className="text-center py-10">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3"
                style={{
                  background: "linear-gradient(135deg, #e8f4ec, #d4eadb)",
                }}
              >
                <CheckSquare size={22} style={{ color: "#4a7c59" }} />
              </div>
              <p className="text-sm font-semibold text-gray-700">
                No tasks yet
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Create your first task to get started
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {recentTasks.map(
                (task: {
                  _id: string;
                  title: string;
                  status: string;
                  priority: string;
                }) => (
                  <div
                    key={task._id}
                    className="task-card flex items-center gap-3"
                  >
                    <div
                      className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[task.status] || "bg-gray-300"}`}
                    />
                    <p className="text-sm font-medium text-gray-800 flex-1 truncate">
                      {task.title}
                    </p>
                    <span
                      className={`status-badge ${PRIORITY_BADGE[task.priority] || "bg-gray-100 text-gray-500"}`}
                    >
                      {task.priority}
                    </span>
                  </div>
                ),
              )}
            </div>
          )}
        </motion.div>

        {/* Projects Panel */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
          className="bg-white rounded-2xl border p-6"
          style={{
            borderColor: "var(--color-border)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-gray-900">Projects</h2>
            <Link href="/onboarding/create-project">
              <button
                id="new-project-dash-btn"
                className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors"
              >
                <Plus size={15} className="text-gray-500" />
              </button>
            </Link>
          </div>

          {!projects || projects.length === 0 ? (
            <div className="text-center py-8">
              <FolderKanban size={28} className="mx-auto text-gray-300 mb-2" />
              <p className="text-sm text-gray-400">No projects yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {projects.map(
                (project: { _id: string; name: string; color: string }) => (
                  <Link
                    key={project._id}
                    href={`/projects/${project._id}/list`}
                    className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-gray-50 transition-colors group"
                  >
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${project.color}20` }}
                    >
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: project.color }}
                      />
                    </div>
                    <span className="text-sm font-medium text-gray-700 group-hover:text-gray-900 truncate">
                      {project.name}
                    </span>
                    <ArrowRight
                      size={13}
                      className="text-gray-300 group-hover:text-gray-500 ml-auto shrink-0"
                    />
                  </Link>
                ),
              )}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

const STATUS_DOT: Record<string, string> = {
  todo: "bg-gray-400",
  "in-progress": "bg-blue-500",
  review: "bg-amber-500",
  done: "bg-emerald-500",
};

const PRIORITY_BADGE: Record<string, string> = {
  urgent: "bg-red-100 text-red-600",
  high: "bg-orange-100 text-orange-600",
  medium: "bg-yellow-100 text-yellow-600",
  low: "bg-gray-100 text-gray-500",
};
