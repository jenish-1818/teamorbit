"use client";

import { use, useState } from "react";
import useSWR from "swr";
import { ListView } from "@/components/tasks/ListView";
import { TaskDetailModal, type TaskItem } from "@/components/tasks/TaskDetailModal";
import { createTaskAction, updateTaskAction, bulkUpdateTasksAction, bulkDeleteTasksAction, bulkDuplicateTasksAction } from "@/actions/task";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SpaceListPage({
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

  const { data: members = [] } = useSWR<Array<{ id?: string; userId?: string; name?: string; email?: string }>>(
    `/api/workspaces/${workspaceId}/members`,
    fetcher
  );

  const defaultListId = space?.lists?.[0]?._id || "default";

  const handleCreateTask = async (statusId: string, title: string) => {
    await createTaskAction({
      workspaceId,
      spaceId,
      listId: defaultListId,
      title,
      statusId,
    });
    mutate();
  };

  const handleToggleComplete = async (taskId: string, currentStatus: string) => {
    const nextStatus = currentStatus === "done" ? "todo" : "done";
    await updateTaskAction(taskId, { statusId: nextStatus });
    mutate();
  };

  const handleTaskUpdate = async (taskId: string, updates: Partial<TaskItem>) => {
    const patch: Record<string, unknown> = { ...updates };
    if (updates.status) patch.statusId = updates.status;
    await updateTaskAction(taskId, patch);
    mutate();
  };

  return (
    <div className="h-full">
      <ListView
        tasks={tasks}
        workspaceId={workspaceId}
        spaceId={spaceId}
        members={members}
        onSelectTask={(task) => setSelectedTask(task)}
        onCreateTask={handleCreateTask}
        onToggleComplete={handleToggleComplete}
        onUpdateTask={handleTaskUpdate}
        onBulkUpdate={async (taskIds, updates) => {
          await bulkUpdateTasksAction(taskIds, updates);
          mutate();
        }}
        onBulkDelete={async (taskIds) => {
          await bulkDeleteTasksAction(taskIds);
          mutate();
        }}
        onBulkDuplicate={async (taskIds) => {
          await bulkDuplicateTasksAction(workspaceId, spaceId, taskIds);
          mutate();
        }}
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
