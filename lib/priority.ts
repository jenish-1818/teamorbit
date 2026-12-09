export interface PriorityConfig {
  id: string;
  name: string;
  icon: string;
  color: string;
}

export const PRIORITIES: PriorityConfig[] = [
  { id: "no-priority", name: "No Priority", icon: "😴", color: "#64748b" },
  { id: "urgent", name: "Urgent Priority", icon: "🚨", color: "#ef4444" },
  { id: "high", name: "High Priority", icon: "⚡", color: "#f97316" },
  { id: "medium", name: "Medium Priority", icon: "🚶", color: "#eab308" },
  { id: "low", name: "Low Priority", icon: "🐢", color: "#3b82f6" },
];

export function getPriority(priorityKey?: string): PriorityConfig {
  if (!priorityKey) return PRIORITIES[0];
  const normalized = priorityKey.toLowerCase().trim().replace(/\s+priority$/i, "").replace(/\s+/g, "-");
  
  if (normalized === "urgent" || normalized === "urgent-priority") return PRIORITIES[1];
  if (normalized === "high" || normalized === "high-priority") return PRIORITIES[2];
  if (normalized === "medium" || normalized === "medium-priority") return PRIORITIES[3];
  if (normalized === "low" || normalized === "low-priority") return PRIORITIES[4];
  
  return PRIORITIES[0];
}
