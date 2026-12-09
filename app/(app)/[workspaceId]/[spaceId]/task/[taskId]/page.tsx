import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { tasksCol, spacesCol } from "@/lib/db/collections";
import Link from "next/link";
import { ArrowLeft, CheckSquare, Calendar, User, Flag, MessageSquare } from "lucide-react";
import { getPriority } from "@/lib/priority";
import { format } from "date-fns";

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ workspaceId: string; spaceId: string; taskId: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { workspaceId, spaceId, taskId } = await params;

  const [tCol, spCol] = await Promise.all([tasksCol(), spacesCol()]);
  const [task, space] = await Promise.all([
    tCol.findOne({ _id: taskId }),
    spCol.findOne({ _id: spaceId }),
  ]);

  if (!task) {
    return (
      <div className="p-8 text-center text-white space-y-4">
        <h1 className="text-xl font-bold">Task Not Found</h1>
        <Link
          href={`/${workspaceId}/${spaceId}/board`}
          className="text-xs text-[#10b981] hover:underline"
        >
          Return to Board
        </Link>
      </div>
    );
  }

  const prio = getPriority(task.priority);

  return (
    <div className="p-8 max-w-4xl mx-auto space-y-6 text-white select-none">
      {/* Back button */}
      <div className="flex items-center gap-3 pb-4 border-b border-[#1e2334]">
        <Link
          href={`/${workspaceId}/${spaceId}/board`}
          className="p-2 rounded-xl bg-[#171b29] hover:bg-[#202538] text-[#94a3b8] hover:text-white transition-colors"
        >
          <ArrowLeft size={16} />
        </Link>
        <span className="text-xs text-[#64748b]">
          {space?.name || "Space"} / #{task.seqNumber || task._id.slice(-4)}
        </span>
      </div>

      {/* Main card */}
      <div className="p-6 rounded-2xl bg-[#131622] border border-[#202638] space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#1f2436] text-[#94a3b8]">
            #{task.seqNumber || task._id.slice(-4)}
          </span>
          <span
            className="text-xs px-2.5 py-1 rounded-lg border font-semibold flex items-center gap-1.5"
            style={{
              backgroundColor: `${prio.color}15`,
              borderColor: `${prio.color}35`,
              color: prio.color,
            }}
          >
            <span>{prio.icon}</span>
            <span>{prio.name}</span>
          </span>
        </div>

        <h1 className="text-2xl font-bold">{task.title}</h1>

        {task.description && (
          <div className="text-xs text-[#94a3b8] whitespace-pre-wrap leading-relaxed border-t border-[#1b2030] pt-4">
            {task.description}
          </div>
        )}

        {/* Metadata */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-[#1b2030] pt-4 text-xs">
          <div>
            <span className="text-[#64748b] block mb-1">Status</span>
            <span className="font-semibold capitalize text-white">{task.statusId || "todo"}</span>
          </div>
          <div>
            <span className="text-[#64748b] block mb-1">Due Date</span>
            <span className="font-semibold text-white">
              {task.dueDate ? format(new Date(task.dueDate), "MMM d, yyyy") : "None"}
            </span>
          </div>
          <div>
            <span className="text-[#64748b] block mb-1">Story Points</span>
            <span className="font-semibold text-white">{task.storyPoints ?? "None"}</span>
          </div>
          <div>
            <span className="text-[#64748b] block mb-1">Subtasks</span>
            <span className="font-semibold text-white">{task.subtasks?.length || 0}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
