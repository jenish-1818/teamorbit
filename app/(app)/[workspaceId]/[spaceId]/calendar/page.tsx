"use client";

import { use, useState } from "react";
import useSWR from "swr";
import { CalendarView } from "@/components/tasks/CalendarView";
import { TaskDetailModal, type TaskItem } from "@/components/tasks/TaskDetailModal";
import { createTaskAction, updateTaskAction } from "@/actions/task";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function SpaceCalendarPage({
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

  const handleTaskCreate = async (title: string, dueDate: string) => {
    await createTaskAction({
      workspaceId,
      spaceId,
      listId: defaultListId,
      title,
      dueDate,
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
    <div className="h-full">
      <CalendarView
        tasks={tasks}
        onSelectTask={(task) => setSelectedTask(task)}
        onTaskCreate={handleTaskCreate}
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
