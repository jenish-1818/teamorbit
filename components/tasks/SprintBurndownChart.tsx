"use client";

import { useState, useMemo } from "react";
import {
  TrendingDown,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Flame,
  Info,
} from "lucide-react";
import { format, differenceInDays, addDays, isAfter, isBefore, parseISO } from "date-fns";
import type { TaskItem } from "./TaskDetailModal";

interface Sprint {
  _id: string;
  name: string;
  goal?: string;
  status: "planning" | "active" | "closed";
  startDate?: string;
  endDate?: string;
  initialStoryPoints?: number;
}

interface SprintBurndownChartProps {
  sprint: Sprint;
  tasks: TaskItem[];
}

export function SprintBurndownChart({ sprint, tasks }: SprintBurndownChartProps) {
  const [hoveredPoint, setHoveredPoint] = useState<{
    dayLabel: string;
    ideal: number;
    actual: number | null;
    x: number;
    yActual: number | null;
    yIdeal: number;
  } | null>(null);

  // Parse dates with safe fallbacks (default to a 14-day sprint starting today/recent)
  const { startDate, endDate, totalDays } = useMemo(() => {
    let start = sprint.startDate ? new Date(sprint.startDate) : new Date();
    let end = sprint.endDate ? new Date(sprint.endDate) : addDays(start, 14);

    if (isNaN(start.getTime())) start = new Date();
    if (isNaN(end.getTime()) || isBefore(end, start)) end = addDays(start, 14);

    const diff = Math.max(1, differenceInDays(end, start));
    return { startDate: start, endDate: end, totalDays: diff };
  }, [sprint.startDate, sprint.endDate]);

  // Points calculation
  const { totalPoints, completedPoints, remainingPoints, dayPoints } = useMemo(() => {
    const total = tasks.reduce((sum, t) => sum + (t.storyPoints || 1), 0);
    const completedTasks = tasks.filter(
      (t) => t.statusId === "done" || t.status?.toLowerCase() === "done"
    );
    const completed = completedTasks.reduce((sum, t) => sum + (t.storyPoints || 1), 0);
    const remaining = Math.max(0, total - completed);

    // Calculate daily data points from day 0 to totalDays
    const today = new Date();
    const daysData = [];

    for (let i = 0; i <= totalDays; i++) {
      const currentDate = addDays(startDate, i);
      const isPastOrToday = isBefore(currentDate, today) || format(currentDate, "yyyy-MM-dd") === format(today, "yyyy-MM-dd");

      // Ideal line drops linearly from total to 0
      const ideal = Math.max(0, Number((total - (total / totalDays) * i).toFixed(1)));

      let actual: number | null = null;
      if (isPastOrToday) {
        // Calculate points completed by this specific date
        const pointsDoneByDate = completedTasks
          .filter((t) => {
            const compDate = t.updatedAt ? new Date(t.updatedAt) : new Date();
            return isBefore(compDate, addDays(currentDate, 1));
          })
          .reduce((sum, t) => sum + (t.storyPoints || 1), 0);

        actual = Math.max(0, total - pointsDoneByDate);
      }

      daysData.push({
        dayIndex: i,
        date: currentDate,
        label: format(currentDate, "MMM d"),
        ideal,
        actual,
      });
    }

    return {
      totalPoints: total,
      completedPoints: completed,
      remainingPoints: remaining,
      dayPoints: daysData,
    };
  }, [tasks, startDate, totalDays]);

  // Chart dimensions
  const width = 640;
  const height = 220;
  const padding = { top: 20, right: 30, bottom: 35, left: 40 };

  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  const maxVal = Math.max(totalPoints, 1);

  // Coordinate mappers
  const getX = (index: number) => padding.left + (index / Math.max(1, totalDays)) * chartWidth;
  const getY = (val: number) => padding.top + chartHeight - (val / maxVal) * chartHeight;

  // SVG Paths
  const idealPath = useMemo(() => {
    return dayPoints
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(d.ideal)}`)
      .join(" ");
  }, [dayPoints, totalDays, maxVal]);

  const actualPointsList = useMemo(() => {
    return dayPoints.filter((d) => d.actual !== null) as Array<{
      dayIndex: number;
      date: Date;
      label: string;
      ideal: number;
      actual: number;
    }>;
  }, [dayPoints]);

  const actualPath = useMemo(() => {
    if (actualPointsList.length === 0) return "";
    return actualPointsList
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(d.dayIndex)} ${getY(d.actual)}`)
      .join(" ");
  }, [actualPointsList, maxVal]);

  const actualAreaPath = useMemo(() => {
    if (actualPointsList.length === 0) return "";
    const firstX = getX(actualPointsList[0].dayIndex);
    const lastX = getX(actualPointsList[actualPointsList.length - 1].dayIndex);
    const baselineY = padding.top + chartHeight;

    const linePart = actualPointsList
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(d.dayIndex)} ${getY(d.actual)}`)
      .join(" ");

    return `${linePart} L ${lastX} ${baselineY} L ${firstX} ${baselineY} Z`;
  }, [actualPointsList, chartHeight, padding.top]);

  // Current status evaluation
  const latestActual = actualPointsList[actualPointsList.length - 1]?.actual ?? totalPoints;
  const latestIdeal = actualPointsList[actualPointsList.length - 1]?.ideal ?? totalPoints;
  const isOnTrack = latestActual <= latestIdeal;

  const daysLeft = Math.max(0, differenceInDays(endDate, new Date()));
  const completionRate = totalPoints > 0 ? Math.round((completedPoints / totalPoints) * 100) : 0;

  return (
    <div
      className="rounded-2xl p-5 shadow-sm space-y-5 transition-colors duration-200 select-none"
      style={{
        backgroundColor: "var(--bg-card)",
        border: "1px solid var(--border-color)",
      }}
    >
      {/* Header & Status */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className="p-2 rounded-xl flex items-center justify-center"
            style={{
              backgroundColor: "var(--accent-green-bg)",
              color: "var(--accent-green)",
            }}
          >
            <TrendingDown size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                Sprint Burn-down Chart
              </h3>
              <span
                className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                style={{
                  backgroundColor: isOnTrack
                    ? "var(--accent-green-bg)"
                    : "rgba(239, 68, 68, 0.12)",
                  color: isOnTrack ? "var(--accent-green)" : "#ef4444",
                }}
              >
                {isOnTrack ? (
                  <>
                    <CheckCircle2 size={10} />
                    On Track
                  </>
                ) : (
                  <>
                    <AlertTriangle size={10} />
                    Behind Schedule
                  </>
                )}
              </span>
            </div>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              {format(startDate, "MMM d, yyyy")} — {format(endDate, "MMM d, yyyy")} ({totalDays} days total)
            </p>
          </div>
        </div>

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
            <span
              className="w-3 h-0.5 border-t-2 border-dashed inline-block"
              style={{ borderColor: "var(--text-muted)" }}
            />
            <span>Ideal Burn</span>
          </div>
          <div className="flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
            <span
              className="w-3 h-1 rounded-full inline-block"
              style={{ backgroundColor: "var(--accent-green)" }}
            />
            <span>Actual Remaining</span>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div
          className="p-3 rounded-xl space-y-1"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
          }}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "var(--text-muted)" }}>
            Total Scope
          </span>
          <p className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            {totalPoints} <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>pts</span>
          </p>
        </div>

        <div
          className="p-3 rounded-xl space-y-1"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
          }}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "var(--text-muted)" }}>
            Completed
          </span>
          <p className="text-lg font-bold" style={{ color: "var(--accent-green)" }}>
            {completedPoints} <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>({completionRate}%)</span>
          </p>
        </div>

        <div
          className="p-3 rounded-xl space-y-1"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
          }}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "var(--text-muted)" }}>
            Remaining
          </span>
          <p className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            {remainingPoints} <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>pts</span>
          </p>
        </div>

        <div
          className="p-3 rounded-xl space-y-1"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1px solid var(--border-color)",
          }}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: "var(--text-muted)" }}>
            Time Left
          </span>
          <p className="text-lg font-bold" style={{ color: "#f59e0b" }}>
            {daysLeft} <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>days</span>
          </p>
        </div>
      </div>

      {/* SVG Interactive Chart */}
      <div className="relative w-full overflow-hidden pt-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-48 overflow-visible"
        >
          <defs>
            {/* Gradient under actual line */}
            <linearGradient id="burndownGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--accent-green)" stopOpacity="0.25" />
              <stop offset="100%" stopColor="var(--accent-green)" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct) => {
            const val = Math.round(maxVal * (1 - pct));
            const y = padding.top + chartHeight * pct;
            return (
              <g key={pct}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={padding.left + chartWidth}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={padding.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="var(--text-muted)"
                  fontFamily="sans-serif"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Ideal line (dotted) */}
          <path
            d={idealPath}
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            opacity="0.75"
          />

          {/* Actual line area fill */}
          {actualAreaPath && (
            <path d={actualAreaPath} fill="url(#burndownGrad)" />
          )}

          {/* Actual line (solid accent) */}
          {actualPath && (
            <path
              d={actualPath}
              fill="none"
              stroke="var(--accent-green)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data Points */}
          {actualPointsList.map((d, i) => {
            const cx = getX(d.dayIndex);
            const cy = getY(d.actual);
            const isHovered = hoveredPoint?.dayLabel === d.label;

            return (
              <g key={i}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={isHovered ? 5 : 3.5}
                  fill="var(--accent-green)"
                  stroke="var(--bg-card)"
                  strokeWidth="2"
                  className="cursor-pointer transition-all"
                  onMouseEnter={() =>
                    setHoveredPoint({
                      dayLabel: d.label,
                      ideal: d.ideal,
                      actual: d.actual,
                      x: cx,
                      yActual: cy,
                      yIdeal: getY(d.ideal),
                    })
                  }
                  onMouseLeave={() => setHoveredPoint(null)}
                />
              </g>
            );
          })}

          {/* X Axis Labels */}
          {dayPoints
            .filter((_, i) => i === 0 || i === Math.floor(totalDays / 2) || i === totalDays)
            .map((d, idx) => (
              <text
                key={idx}
                x={getX(d.dayIndex)}
                y={height - 8}
                textAnchor={idx === 0 ? "start" : idx === 2 ? "end" : "middle"}
                fontSize="10"
                fill="var(--text-muted)"
                fontFamily="sans-serif"
              >
                {d.label}
              </text>
            ))}
        </svg>

        {/* Hover Tooltip */}
        {hoveredPoint && (
          <div
            className="absolute z-30 pointer-events-none p-2 rounded-xl shadow-xl text-xs space-y-1 transform -translate-x-1/2 -translate-y-full"
            style={{
              left: `${(hoveredPoint.x / width) * 100}%`,
              top: `${Math.max(10, ((hoveredPoint.yActual || 50) / height) * 100 - 15)}%`,
              backgroundColor: "var(--bg-surface)",
              border: "1px solid var(--border-color)",
              color: "var(--text-primary)",
            }}
          >
            <p className="font-bold text-[11px] pb-1 border-b" style={{ borderColor: "var(--border-subtle)" }}>
              {hoveredPoint.dayLabel}
            </p>
            <div className="flex items-center justify-between gap-3 text-[10px]">
              <span style={{ color: "var(--text-muted)" }}>Ideal:</span>
              <span className="font-semibold">{hoveredPoint.ideal} pts</span>
            </div>
            {hoveredPoint.actual !== null && (
              <div className="flex items-center justify-between gap-3 text-[10px]">
                <span style={{ color: "var(--accent-green)" }}>Remaining:</span>
                <span className="font-bold">{hoveredPoint.actual} pts</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
