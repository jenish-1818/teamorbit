"use client";

import { use, useState } from "react";
import useSWR from "swr";
import { KanbanBoard } from "@/components/tasks/KanbanBoard";
import { TaskDetailModal, type TaskItem } from "@/components/tasks/TaskDetailModal";
import { createTaskAction, updateTaskAction } from "@/actions/task";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const STATUSES = [
  { id: "todo", name: "To Do", color: "#94a3b8" },
  { id: "in_progress", name: "In Progress", color: "#3b82f6" },
  { id: "review", name: "Review", color: "#f59e0b" },
  { id: "done", name: "Done", color: "#10b981" },
];

export default function SpaceBoardPage({
  params,
}: {
  params: Promise<{ workspaceId: string; spaceId: string }>;
}) {
  const { workspaceId, spaceId } = use(params);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);

  const { data: space } = useSWR(
    `/api/workspaces/${workspaceId}/spaces/${spaceId}`,
    fetcher
  );

  const { data: tasks = [], mutate } = useSWR<TaskItem[]>(
    `/api/tasks?workspaceId=${workspaceId}&spaceId=${spaceId}`,
    fetcher
  );

  const defaultListId = space?.lists?.[0]?._id || "default";

  // Adapt tasks to match status IDs if needed
  const normalizedTasks = tasks.map((t) => ({
    ...t,
    status: t.statusId || t.status?.toLowerCase().replace(/\s+/g, "_") || "todo",
  }));

  const handleTaskCreate = async (title: string, status: string) => {
    await createTaskAction({
      workspaceId,
      spaceId,
      listId: defaultListId,
      title,
      statusId: status,
    });
    mutate();
  };

  const handleTaskUpdate = async (taskId: string, updates: Partial<TaskItem>) => {
    const patch: Record<string, unknown> = { ...updates };
    if (updates.status) patch.statusId = updates.status;
    await updateTaskAction(taskId, patch);
    mutate();
  };

  return (
    <div className="h-full flex flex-col">
      <KanbanBoard
        tasks={normalizedTasks as any}
        statuses={STATUSES}
        projectId={spaceId}
        onTaskClick={(task) => setSelectedTask(task as unknown as TaskItem)}
        onTaskCreate={handleTaskCreate}
        onTaskUpdate={handleTaskUpdate}
      />

      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          projectName={space?.name || "Space"}
          onClose={() => setSelectedTask(null)}
          onUpdate={async (taskId, updates) => {
            await handleTaskUpdate(taskId, updates);
            setSelectedTask((prev) => (prev ? { ...prev, ...updates } : null));
          }}
        />
      )}
    </div>
  );
}
