"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";

/* ── Theme Color Definitions ── */
export interface ThemeColor {
  id: string;
  name: string;
  swatch: string;
  accent: string;
}

export const THEME_COLORS: ThemeColor[] = [
  { id: "black",   name: "Black",   swatch: "#475569", accent: "#334155" },
  { id: "purple",  name: "Purple",  swatch: "#7b68ee", accent: "#6c5ce7" },
  { id: "blue",    name: "Blue",    swatch: "#0ea5e9", accent: "#0284c7" },
  { id: "pink",    name: "Pink",    swatch: "#ec4899", accent: "#db2777" },
  { id: "violet",  name: "Violet",  swatch: "#a855f7", accent: "#9333ea" },
  { id: "indigo",  name: "Indigo",  swatch: "#6366f1", accent: "#4f46e5" },
  { id: "orange",  name: "Orange",  swatch: "#ea580c", accent: "#c2410c" },
  { id: "teal",    name: "Teal",    swatch: "#0d9488", accent: "#0f766e" },
  { id: "bronze",  name: "Bronze",  swatch: "#9a7b66", accent: "#7d614f" },
  { id: "mint",    name: "Mint",    swatch: "#10b981", accent: "#059669" },
];

export type AppearanceMode = "light" | "dark" | "auto";

/* ── Context ── */
interface ThemeContextValue {
  appearance: AppearanceMode;
  resolvedMode: "light" | "dark";
  themeColorId: string;
  themeColor: ThemeColor;
  setAppearance: (mode: AppearanceMode) => void;
  setThemeColorId: (id: string) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within <ThemeProvider>");
  return ctx;
}

/* ── Helper: hex to rgb string ── */
function hexToRgb(hex: string): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

/* ── Provider Component ── */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [appearance, setAppearanceState] = useState<AppearanceMode>("dark");
  const [themeColorId, setThemeColorIdState] = useState<string>("mint");
  const [systemPrefersDark, setSystemPrefersDark] = useState(true);

  const resolvedMode: "light" | "dark" =
    appearance === "auto"
      ? systemPrefersDark
        ? "dark"
        : "light"
      : appearance;

  const themeColor = THEME_COLORS.find((c) => c.id === themeColorId) || THEME_COLORS[9]; // mint default

  // ── Load from localStorage on mount ──
  useEffect(() => {
    try {
      const savedApp = localStorage.getItem("teamorbit_appearance") as AppearanceMode | null;
      const savedThm = localStorage.getItem("teamorbit_theme");
      if (savedApp && ["light", "dark", "auto"].includes(savedApp)) setAppearanceState(savedApp);
      if (savedThm) setThemeColorIdState(savedThm);
    } catch { /* SSR / private browsing */ }
  }, []);

  // ── Listen for system color scheme changes ──
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    setSystemPrefersDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // ── Apply appearance class + CSS vars whenever anything changes ──
  useEffect(() => {
    const root = document.documentElement;

    // Set color mode class
    root.classList.remove("light", "dark");
    root.classList.add(resolvedMode);
    root.setAttribute("data-theme-mode", resolvedMode);

    // Set accent color CSS variables
    root.style.setProperty("--accent-green", themeColor.swatch);
    root.style.setProperty("--accent-green-hover", themeColor.accent);
    root.style.setProperty("--accent-green-bg", `rgba(${hexToRgb(themeColor.swatch)}, 0.12)`);

    // Apply mode-specific variables
    if (resolvedMode === "light") {
      root.style.setProperty("--bg-app", "#f8fafc");
      root.style.setProperty("--bg-sidebar", "#ffffff");
      root.style.setProperty("--bg-header", "#ffffff");
      root.style.setProperty("--bg-surface", "#f1f5f9");
      root.style.setProperty("--bg-surface-hover", "#e2e8f0");
      root.style.setProperty("--bg-card", "#ffffff");
      root.style.setProperty("--bg-card-hover", "#f8fafc");
      root.style.setProperty("--border-color", "#e2e8f0");
      root.style.setProperty("--border-subtle", "#f1f5f9");
      root.style.setProperty("--text-primary", "#0f172a");
      root.style.setProperty("--text-secondary", "#475569");
      root.style.setProperty("--text-muted", "#94a3b8");
    } else {
      root.style.setProperty("--bg-app", "#0b0c10");
      root.style.setProperty("--bg-sidebar", "#111319");
      root.style.setProperty("--bg-header", "#12141d");
      root.style.setProperty("--bg-surface", "#171a23");
      root.style.setProperty("--bg-surface-hover", "#212532");
      root.style.setProperty("--bg-card", "#1c1f2b");
      root.style.setProperty("--bg-card-hover", "#262a39");
      root.style.setProperty("--border-color", "#272b3a");
      root.style.setProperty("--border-subtle", "#1e2230");
      root.style.setProperty("--text-primary", "#ffffff");
      root.style.setProperty("--text-secondary", "#94a3b8");
      root.style.setProperty("--text-muted", "#64748b");
    }
  }, [resolvedMode, themeColor]);

  const setAppearance = useCallback((mode: AppearanceMode) => {
    setAppearanceState(mode);
    try { localStorage.setItem("teamorbit_appearance", mode); } catch {}
  }, []);

  const setThemeColorId = useCallback((id: string) => {
    setThemeColorIdState(id);
    try { localStorage.setItem("teamorbit_theme", id); } catch {}
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        appearance,
        resolvedMode,
        themeColorId,
        themeColor,
        setAppearance,
        setThemeColorId,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}
