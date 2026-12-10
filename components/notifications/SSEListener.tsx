"use client";

import { useEffect, useRef } from "react";
import { useSWRConfig } from "swr";

export function SSEListener({ workspaceId }: { workspaceId: string }) {
  const { mutate } = useSWRConfig();
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!workspaceId) return;

    const url = `/api/me/notifications/stream?workspaceId=${encodeURIComponent(workspaceId)}`;
    const es = new EventSource(url);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === "notification") {
          // Revalidate notification badge & lists
          mutate((key: unknown) => typeof key === "string" && key.includes("/api/me/notifications"));
        } else if (
          data.type === "task_created" ||
          data.type === "task_moved" ||
          data.type === "data_changed"
        ) {
          // Revalidate tasks
          mutate((key: unknown) => typeof key === "string" && key.includes("/api/tasks"));
          mutate((key: unknown) => typeof key === "string" && key.includes("/api/sprints"));
        }
      } catch {
        // Heartbeat or malformed event
      }
    };

    es.onerror = () => {
      // EventSource auto-reconnects
    };

    return () => {
      es.close();
      eventSourceRef.current = null;
    };
  }, [workspaceId, mutate]);

  return null;
}
