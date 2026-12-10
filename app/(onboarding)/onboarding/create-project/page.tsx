"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Layers, ArrowRight } from "lucide-react";

const PROJECT_COLORS = [
  "#6366f1", // purple
  "#3b82f6", // blue
  "#06b6d4", // cyan
  "#10b981", // green
  "#eab308", // yellow
  "#f97316", // orange
  "#ef4444", // red
  "#ec4899", // pink
  "#8b5cf6", // violet
];

export default function CreateProjectPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [selectedColor, setSelectedColor] = useState(PROJECT_COLORS[0]);
  const [isLoading, setIsLoading] = useState(false);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);

  // Fetch user's workspace
  useEffect(() => {
    fetch("/api/workspaces")
      .then((r) => r.json())
      .then((data) => {
        const workspaces = data.workspaces || data;
        if (Array.isArray(workspaces) && workspaces.length > 0) {
          setWorkspaceId(workspaces[0]._id);
        }
      })
      .catch(console.error);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || isLoading || !workspaceId) return;

    setIsLoading(true);
    try {
      // Create a Space in the user's workspace
      const res = await fetch(`/api/workspaces/${workspaceId}/spaces`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          color: selectedColor,
          icon: "Folder",
        }),
      });

      if (res.ok) {
        const space = await res.json();

        // Mark onboarding complete
        await fetch("/api/me/onboarding-complete", { method: "POST" });

        router.push(`/${workspaceId}/${space._id || space.spaceId}/board`);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="auth-card w-full max-w-[480px] bg-white rounded-3xl p-8 sm:p-9 shadow-sm border border-gray-100/80"
    >
      {/* Icon */}
      <div className="w-12 h-12 rounded-2xl bg-[#eaf2ec] flex items-center justify-center mb-6">
        <Layers size={22} className="text-[#5d7f6d]" />
      </div>

      <h1 className="text-xl font-bold uppercase tracking-tight text-[#1a2b1d] mb-2">
        CREATE YOUR FIRST PROJECT
      </h1>
      <p className="text-sm text-gray-500 leading-relaxed mb-7">
        A Project is where your team&apos;s work lives — like a department or team area. You can create more later.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Project Name with color dot */}
        <div>
          <label
            htmlFor="project-name"
            className="block text-xs font-bold uppercase tracking-wider text-[#1a2b1d] mb-2"
          >
            PROJECT NAME
          </label>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl border border-gray-200 bg-white flex items-center justify-center shrink-0">
              <div
                className="w-3.5 h-3.5 rounded-full transition-colors"
                style={{ backgroundColor: selectedColor }}
              />
            </div>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Product, Engineering, Design"
              required
              maxLength={80}
              className="w-full px-4 py-3 rounded-xl border-2 border-[#688a78] focus:border-[#4a7c59] bg-white text-sm text-gray-900 placeholder-gray-400 outline-none flex-1 transition-all"
            />
          </div>
        </div>

        {/* Color Picker */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#1a2b1d] mb-3">
            COLOR
          </label>
          <div className="flex flex-wrap gap-2.5 items-center">
            {PROJECT_COLORS.map((color, i) => (
              <button
                key={`${color}-${i}`}
                type="button"
                id={`color-${color.replace("#", "")}`}
                onClick={() => setSelectedColor(color)}
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                  selectedColor === color
                    ? "scale-110 ring-2 ring-offset-2 ring-[#5d7f6d]"
                    : "hover:scale-105"
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Select color ${color}`}
              />
            ))}
          </div>
        </div>

        {/* Submit */}
        <button
          id="create-project-btn"
          type="submit"
          disabled={!name.trim() || isLoading || !workspaceId}
          className="w-full py-3.5 rounded-xl bg-[#83a192] hover:bg-[#739283] disabled:opacity-50 text-white font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all mt-6 shadow-sm"
        >
          {isLoading ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Creating…
            </>
          ) : (
            <>
              <ArrowRight size={14} />
              CREATE PROJECT & CONTINUE
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}
