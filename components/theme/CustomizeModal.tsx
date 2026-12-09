"use client";

import { useState, useEffect } from "react";
import { X, Check } from "lucide-react";
import {
  useTheme,
  THEME_COLORS,
  type AppearanceMode,
  type ThemeColor,
} from "@/components/providers/ThemeProvider";

interface CustomizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "Navigation" | "Home" | "Sections" | "Themes";
}

export function CustomizeModal({
  isOpen,
  onClose,
  initialTab = "Themes",
}: CustomizeModalProps) {
  const {
    appearance,
    themeColorId,
    themeColor,
    setAppearance,
    setThemeColorId,
  } = useTheme();

  const [activeTab, setActiveTab] = useState<
    "Navigation" | "Home" | "Sections" | "Themes"
  >(initialTab);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: Array<"Navigation" | "Home" | "Sections" | "Themes"> = [
    "Navigation",
    "Home",
    "Sections",
    "Themes",
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in select-none"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl p-6 shadow-2xl space-y-5 relative transition-colors duration-200"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
          color: "var(--text-primary)",
        }}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-1.5 rounded-full hover:opacity-80 transition-opacity cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface)",
            color: "var(--text-muted)",
          }}
        >
          <X size={16} />
        </button>

        {/* Modal Header */}
        <div className="space-y-1">
          <h2 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Customize
          </h2>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            Personalize and organize your ClickUp interface
          </p>
        </div>

        {/* Tabs */}
        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-2xl text-xs font-semibold"
          style={{
            backgroundColor: "var(--bg-surface)",
          }}
        >
          {tabs.map((tab) => {
            const isTabActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className="py-1.5 px-2 rounded-xl text-center transition-all cursor-pointer truncate"
                style={{
                  backgroundColor: isTabActive ? "var(--bg-card)" : "transparent",
                  color: isTabActive ? "var(--text-primary)" : "var(--text-muted)",
                  boxShadow: isTabActive ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                }}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Tab Content: Themes */}
        {activeTab === "Themes" ? (
          <div className="space-y-5 max-h-[65vh] overflow-y-auto pr-1">
            {/* Appearance Header */}
            <div className="space-y-3">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-secondary)" }}
              >
                Appearance
              </h3>

              {/* Appearance Cards (Light, Dark, Auto) */}
              <div className="grid grid-cols-3 gap-3">
                {/* Light */}
                <div className="space-y-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => setAppearance("light")}
                    className="w-full aspect-[16/11] rounded-2xl p-1.5 transition-all outline-none flex flex-col justify-center cursor-pointer"
                    style={{
                      border:
                        appearance === "light"
                          ? `2px solid ${themeColor.swatch}`
                          : "1px solid var(--border-color)",
                      boxShadow:
                        appearance === "light"
                          ? `0 0 0 3px ${themeColor.swatch}33`
                          : "none",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    {/* Mockup Light */}
                    <div className="w-full h-full bg-[#f8fafc] rounded-xl border border-gray-200 p-1.5 flex gap-1.5 overflow-hidden shadow-inner">
                      <div className="w-4 flex flex-col gap-1 shrink-0">
                        <div
                          className="w-3.5 h-3.5 rounded-md"
                          style={{ backgroundColor: themeColor.swatch }}
                        />
                        <div className="w-3.5 h-3 rounded bg-[#e2e8f0]" />
                        <div className="w-3.5 h-3 rounded bg-[#e2e8f0]" />
                      </div>
                      <div className="flex-1 flex flex-col justify-between py-0.5">
                        <div className="w-8 h-1.5 rounded-full bg-[#e2e8f0]" />
                        <div
                          className="w-7 h-2 rounded-full"
                          style={{ backgroundColor: themeColor.swatch }}
                        />
                        <div className="w-10 h-1.5 rounded-full bg-[#e2e8f0]" />
                      </div>
                    </div>
                  </button>
                  <span
                    className="text-xs block"
                    style={{
                      color:
                        appearance === "light"
                          ? "var(--text-primary)"
                          : "var(--text-muted)",
                      fontWeight: appearance === "light" ? 700 : 500,
                    }}
                  >
                    Light
                  </span>
                </div>

                {/* Dark */}
                <div className="space-y-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => setAppearance("dark")}
                    className="w-full aspect-[16/11] rounded-2xl p-1.5 transition-all outline-none flex flex-col justify-center cursor-pointer"
                    style={{
                      border:
                        appearance === "dark"
                          ? `2px solid ${themeColor.swatch}`
                          : "1px solid var(--border-color)",
                      boxShadow:
                        appearance === "dark"
                          ? `0 0 0 3px ${themeColor.swatch}33`
                          : "none",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    {/* Mockup Dark */}
                    <div className="w-full h-full bg-[#18181b] rounded-xl border border-[#27272a] p-1.5 flex gap-1.5 overflow-hidden shadow-inner">
                      <div className="w-4 flex flex-col gap-1 shrink-0">
                        <div
                          className="w-3.5 h-3.5 rounded-md"
                          style={{ backgroundColor: themeColor.swatch }}
                        />
                        <div className="w-3.5 h-3 rounded bg-[#27272a]" />
                        <div className="w-3.5 h-3 rounded bg-[#27272a]" />
                      </div>
                      <div className="flex-1 flex flex-col justify-between py-0.5">
                        <div className="w-8 h-1.5 rounded-full bg-[#27272a]" />
                        <div
                          className="w-7 h-2 rounded-full"
                          style={{ backgroundColor: themeColor.swatch }}
                        />
                        <div className="w-10 h-1.5 rounded-full bg-[#27272a]" />
                      </div>
                    </div>
                  </button>
                  <span
                    className="text-xs block"
                    style={{
                      color:
                        appearance === "dark"
                          ? "var(--text-primary)"
                          : "var(--text-muted)",
                      fontWeight: appearance === "dark" ? 700 : 500,
                    }}
                  >
                    Dark
                  </span>
                </div>

                {/* Auto */}
                <div className="space-y-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => setAppearance("auto")}
                    className="w-full aspect-[16/11] rounded-2xl p-1.5 transition-all outline-none flex flex-col justify-center cursor-pointer"
                    style={{
                      border:
                        appearance === "auto"
                          ? `2px solid ${themeColor.swatch}`
                          : "1px solid var(--border-color)",
                      boxShadow:
                        appearance === "auto"
                          ? `0 0 0 3px ${themeColor.swatch}33`
                          : "none",
                      backgroundColor: "var(--bg-surface)",
                    }}
                  >
                    {/* Mockup Auto Split */}
                    <div className="w-full h-full rounded-xl border border-gray-200/80 flex overflow-hidden shadow-inner">
                      <div className="w-1/2 bg-[#f8fafc] p-1 flex gap-1 border-r border-gray-300">
                        <div className="w-3 flex flex-col gap-1 shrink-0">
                          <div
                            className="w-2.5 h-2.5 rounded-md"
                            style={{ backgroundColor: themeColor.swatch }}
                          />
                          <div className="w-2.5 h-2.5 rounded bg-[#e2e8f0]" />
                        </div>
                      </div>
                      <div className="w-1/2 bg-[#18181b] p-1 flex gap-1">
                        <div className="w-3 flex flex-col gap-1 shrink-0">
                          <div
                            className="w-2.5 h-2.5 rounded-md"
                            style={{ backgroundColor: themeColor.swatch }}
                          />
                          <div className="w-2.5 h-2.5 rounded bg-[#27272a]" />
                        </div>
                      </div>
                    </div>
                  </button>
                  <span
                    className="text-xs block"
                    style={{
                      color:
                        appearance === "auto"
                          ? "var(--text-primary)"
                          : "var(--text-muted)",
                      fontWeight: appearance === "auto" ? 700 : 500,
                    }}
                  >
                    Auto
                  </span>
                </div>
              </div>
            </div>

            {/* ClickUp theme (Accent Colors) */}
            <div className="space-y-3 pt-1">
              <h3
                className="text-xs font-bold uppercase tracking-wider"
                style={{ color: "var(--text-secondary)" }}
              >
                ClickUp theme
              </h3>

              <div className="grid grid-cols-3 gap-2.5">
                {THEME_COLORS.map((item) => {
                  const isSelected = themeColorId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setThemeColorId(item.id)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-semibold transition-all cursor-pointer outline-none"
                      style={{
                        border: isSelected
                          ? `2px solid ${item.swatch}`
                          : "1px solid var(--border-color)",
                        backgroundColor: isSelected
                          ? `${item.swatch}18`
                          : "var(--bg-surface)",
                        color: isSelected ? item.swatch : "var(--text-secondary)",
                      }}
                    >
                      <div
                        className="w-5 h-5 rounded-lg flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: item.swatch }}
                      >
                        {isSelected && (
                          <Check size={12} className="text-white stroke-[3]" />
                        )}
                      </div>
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-12 text-center text-xs space-y-1" style={{ color: "var(--text-muted)" }}>
            <p className="font-semibold" style={{ color: "var(--text-primary)" }}>{activeTab} Settings</p>
            <p>Customize your workspace {activeTab.toLowerCase()} layout and defaults.</p>
          </div>
        )}
      </div>
    </div>
  );
}
