"use client";

import { useState } from "react";
import { Check, Save } from "lucide-react";
import {
  useTheme,
  THEME_COLORS,
  type AppearanceMode,
  type ThemeColor,
} from "@/components/providers/ThemeProvider";

export default function ThemeSettingsPage() {
  const {
    appearance,
    themeColorId,
    themeColor,
    setAppearance,
    setThemeColorId,
  } = useTheme();

  const [savedNotice, setSavedNotice] = useState(false);

  // Draft states – what the user is previewing before saving
  const [draftAppearance, setDraftAppearance] = useState<AppearanceMode | null>(null);
  const [draftColorId, setDraftColorId] = useState<string | null>(null);

  const activeAppearance = draftAppearance ?? appearance;
  const activeColorId = draftColorId ?? themeColorId;
  const activeColor = THEME_COLORS.find((c) => c.id === activeColorId) || themeColor;

  const hasChanges =
    (draftAppearance !== null && draftAppearance !== appearance) ||
    (draftColorId !== null && draftColorId !== themeColorId);

  const handleSelectAppearance = (mode: AppearanceMode) => {
    setDraftAppearance(mode);
    // Live-preview immediately via ThemeProvider
    setAppearance(mode);
  };

  const handleSelectColor = (color: ThemeColor) => {
    setDraftColorId(color.id);
    // Live-preview immediately via ThemeProvider
    setThemeColorId(color.id);
  };

  const handleSave = () => {
    // Already applied via ThemeProvider; just clear draft + show notice
    setDraftAppearance(null);
    setDraftColorId(null);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Title Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1
            className="text-xl font-bold"
            style={{ color: "var(--text-primary)" }}
          >
            Theme &amp; Appearance
          </h1>
          <p
            className="text-xs mt-1"
            style={{ color: "var(--text-muted)" }}
          >
            Customize how TeamOrbit looks on your device and set your workspace
            accent color.
          </p>
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all"
          style={{
            backgroundColor: savedNotice
              ? "var(--accent-green)"
              : "var(--accent-green)",
            color: "#fff",
            opacity: savedNotice ? 0.85 : 1,
            cursor: "pointer",
          }}
        >
          {savedNotice ? (
            <>
              <Check size={15} />
              Saved!
            </>
          ) : (
            <>
              <Save size={15} />
              Save Changes
            </>
          )}
        </button>
      </div>

      {/* Main Settings Card */}
      <div
        className="rounded-2xl p-6 max-w-xl shadow-sm space-y-6"
        style={{
          backgroundColor: "var(--bg-card)",
          border: "1px solid var(--border-color)",
        }}
      >
        {/* ── Section 1: Appearance ── */}
        <div className="space-y-3">
          <h2
            className="text-xs font-bold uppercase tracking-wider"
            style={{ color: "var(--text-muted)" }}
          >
            Appearance
          </h2>

          <div className="grid grid-cols-3 gap-4 max-w-md">
            {/* Card: Light */}
            <div className="space-y-2 text-center">
              <button
                type="button"
                onClick={() => handleSelectAppearance("light")}
                className="w-full aspect-[16/10] rounded-2xl p-1.5 transition-all outline-none text-left flex flex-col justify-center"
                style={{
                  border:
                    activeAppearance === "light"
                      ? `2px solid ${activeColor.swatch}`
                      : "1px solid var(--border-color)",
                  boxShadow:
                    activeAppearance === "light"
                      ? `0 0 0 3px ${activeColor.swatch}33`
                      : "none",
                }}
              >
                {/* Light UI Mockup */}
                <div className="w-full h-full bg-[#f8fafc] rounded-xl border border-gray-200/80 p-2 flex gap-2 overflow-hidden shadow-inner">
                  <div className="w-5 flex flex-col gap-1.5 shrink-0">
                    <div
                      className="w-4 h-4 rounded-md transition-colors"
                      style={{ backgroundColor: activeColor.swatch }}
                    />
                    <div className="w-4 h-3.5 rounded bg-[#e2e8f0]" />
                    <div className="w-4 h-3.5 rounded bg-[#e2e8f0]" />
                  </div>
                  <div className="flex-1 flex flex-col justify-between py-0.5">
                    <div className="w-10 h-2 rounded-full bg-[#e2e8f0]" />
                    <div
                      className="w-9 h-2.5 rounded-full transition-colors"
                      style={{ backgroundColor: activeColor.swatch }}
                    />
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-1.5 h-1.5 rounded-full shrink-0 transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                      <div className="w-12 h-1.5 rounded-full bg-[#e2e8f0]" />
                    </div>
                  </div>
                </div>
              </button>
              <span
                className="text-xs block font-medium"
                style={{
                  color:
                    activeAppearance === "light"
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  fontWeight: activeAppearance === "light" ? 700 : 500,
                }}
              >
                Light
              </span>
            </div>

            {/* Card: Dark */}
            <div className="space-y-2 text-center">
              <button
                type="button"
                onClick={() => handleSelectAppearance("dark")}
                className="w-full aspect-[16/10] rounded-2xl p-1.5 transition-all outline-none text-left flex flex-col justify-center"
                style={{
                  border:
                    activeAppearance === "dark"
                      ? `2px solid ${activeColor.swatch}`
                      : "1px solid var(--border-color)",
                  boxShadow:
                    activeAppearance === "dark"
                      ? `0 0 0 3px ${activeColor.swatch}33`
                      : "none",
                }}
              >
                {/* Dark UI Mockup */}
                <div className="w-full h-full bg-[#18181b] rounded-xl border border-[#27272a] p-2 flex gap-2 overflow-hidden shadow-inner">
                  <div className="w-5 flex flex-col gap-1.5 shrink-0">
                    <div
                      className="w-4 h-4 rounded-md transition-colors"
                      style={{ backgroundColor: activeColor.swatch }}
                    />
                    <div className="w-4 h-3.5 rounded bg-[#27272a]" />
                    <div className="w-4 h-3.5 rounded bg-[#27272a]" />
                  </div>
                  <div className="flex-1 flex flex-col justify-between py-0.5">
                    <div className="w-10 h-2 rounded-full bg-[#27272a]" />
                    <div
                      className="w-9 h-2.5 rounded-full transition-colors"
                      style={{ backgroundColor: activeColor.swatch }}
                    />
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-1.5 h-1.5 rounded-full shrink-0 transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                      <div className="w-12 h-1.5 rounded-full bg-[#27272a]" />
                    </div>
                  </div>
                </div>
              </button>
              <span
                className="text-xs block font-medium"
                style={{
                  color:
                    activeAppearance === "dark"
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  fontWeight: activeAppearance === "dark" ? 700 : 500,
                }}
              >
                Dark
              </span>
            </div>

            {/* Card: Auto (Split 50/50) */}
            <div className="space-y-2 text-center">
              <button
                type="button"
                onClick={() => handleSelectAppearance("auto")}
                className="w-full aspect-[16/10] rounded-2xl p-1.5 transition-all outline-none text-left flex flex-col justify-center"
                style={{
                  border:
                    activeAppearance === "auto"
                      ? `2px solid ${activeColor.swatch}`
                      : "1px solid var(--border-color)",
                  boxShadow:
                    activeAppearance === "auto"
                      ? `0 0 0 3px ${activeColor.swatch}33`
                      : "none",
                }}
              >
                {/* Split UI Mockup */}
                <div className="w-full h-full rounded-xl border border-gray-200/80 flex overflow-hidden shadow-inner">
                  {/* Left 50% - Light */}
                  <div className="w-1/2 bg-[#f8fafc] p-2 flex gap-1.5 overflow-hidden border-r border-gray-300">
                    <div className="w-4 flex flex-col gap-1.5 shrink-0">
                      <div
                        className="w-3.5 h-3.5 rounded-md transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                      <div className="w-3.5 h-3 rounded bg-[#e2e8f0]" />
                      <div className="w-3.5 h-3 rounded bg-[#e2e8f0]" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between py-0.5 overflow-hidden">
                      <div className="w-6 h-2 rounded-full bg-[#e2e8f0]" />
                      <div
                        className="w-5 h-2.5 rounded-full transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                      <div
                        className="w-1.5 h-1.5 rounded-full shrink-0 transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                    </div>
                  </div>

                  {/* Right 50% - Dark */}
                  <div className="w-1/2 bg-[#18181b] p-2 flex gap-1.5 overflow-hidden">
                    <div className="w-4 flex flex-col gap-1.5 shrink-0">
                      <div
                        className="w-3.5 h-3.5 rounded-md transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                      <div className="w-3.5 h-3 rounded bg-[#27272a]" />
                      <div className="w-3.5 h-3 rounded bg-[#27272a]" />
                    </div>
                    <div className="flex-1 flex flex-col justify-between py-0.5 overflow-hidden">
                      <div className="w-6 h-2 rounded-full bg-[#27272a]" />
                      <div
                        className="w-5 h-2.5 rounded-full transition-colors"
                        style={{ backgroundColor: activeColor.swatch }}
                      />
                      <div className="w-6 h-1.5 rounded-full bg-[#27272a]" />
                    </div>
                  </div>
                </div>
              </button>
              <span
                className="text-xs block font-medium"
                style={{
                  color:
                    activeAppearance === "auto"
                      ? "var(--text-primary)"
                      : "var(--text-muted)",
                  fontWeight: activeAppearance === "auto" ? 700 : 500,
                }}
              >
                Auto
              </span>
            </div>
          </div>
        </div>

        {/* ── Section 2: ClickUp theme (Color Palette) ── */}
        <div className="space-y-4 pt-2">
          <h2
            className="text-sm font-semibold"
            style={{ color: "var(--text-muted)" }}
          >
            Accent Color
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg">
            {THEME_COLORS.map((item) => {
              const isSelected = activeColorId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectColor(item)}
                  className="flex items-center gap-3 px-4 py-2.5 rounded-2xl text-xs font-semibold transition-all outline-none"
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
                  {/* Rounded Color Swatch */}
                  <div
                    className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-transform shadow-xs"
                    style={{ backgroundColor: item.swatch }}
                  >
                    {isSelected && (
                      <Check
                        size={12}
                        className="text-white drop-shadow stroke-[3]"
                      />
                    )}
                  </div>

                  <span className="truncate">{item.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
