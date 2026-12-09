"use client";

import { use, useState } from "react";
import useSWR from "swr";
import { SprintBoard } from "@/components/tasks/SprintBoard";
import { TaskDetailModal, type TaskItem } from "@/components/tasks/TaskDetailModal";
import { updateTaskAction } from "@/actions/task";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SpaceSprintPage({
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

  const { data: sprints = [], mutate: mutateSprints } = useSWR(
    `/api/sprints?workspaceId=${workspaceId}&spaceId=${spaceId}`,
    fetcher
  );

  const { data: tasks = [], mutate: mutateTasks } = useSWR<TaskItem[]>(
    `/api/tasks?workspaceId=${workspaceId}&spaceId=${spaceId}`,
    fetcher
  );

  const defaultListId = space?.lists?.[0]?._id || "default";

  const handleUpdateTaskSprint = async (taskId: string, sprintId: string | null) => {
    await updateTaskAction(taskId, { sprintId: sprintId || undefined });
    mutateTasks();
  };

  const handleTaskUpdate = async (taskId: string, updates: Partial<TaskItem>) => {
    const patch: Record<string, unknown> = { ...updates };
    if (updates.status) patch.statusId = updates.status;
    await updateTaskAction(taskId, patch);
    mutateTasks();
  };

  const refreshAll = () => {
    mutateSprints();
    mutateTasks();
  };

  return (
    <div className="h-full">
      <SprintBoard
        workspaceId={workspaceId}
        spaceId={spaceId}
        listId={defaultListId}
        sprints={sprints}
        tasks={tasks}
        onSelectTask={(task) => setSelectedTask(task)}
        onUpdateTaskSprint={handleUpdateTaskSprint}
        onRefresh={refreshAll}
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
