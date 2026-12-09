"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { Building2, ArrowRight } from "lucide-react";

const LOGO_EMOJIS = ["🚀", "🏢", "⭐", "🎯", "💼", "🔥", "🔧", "📈", "🎨", "🌱"];

export default function CreateWorkspacePage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [selectedLogo, setSelectedLogo] = useState("🏢");
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || isLoading) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), logo: selectedLogo }),
      });

      if (res.ok) {
        router.push("/onboarding/create-project");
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
        <Building2 size={22} className="text-[#5d7f6d]" />
      </div>

      <h1 className="text-xl font-bold uppercase tracking-tight text-[#1a2b1d] mb-2">
        CREATE YOUR WORKSPACE
      </h1>
      <p className="text-sm text-gray-500 leading-relaxed mb-7">
        Your Workspace is your company or team&apos;s home. Everything your team works on lives here.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Workspace Name */}
        <div>
          <label
            htmlFor="workspace-name"
            className="block text-xs font-bold uppercase tracking-wider text-[#1a2b1d] mb-2"
          >
            WORKSPACE NAME
          </label>
          <input
            id="workspace-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Acme Inc"
            required
            maxLength={80}
            className="w-full px-4 py-3 rounded-xl border-2 border-[#688a78] focus:border-[#4a7c59] bg-white text-sm text-gray-900 placeholder-gray-400 outline-none transition-all"
          />
        </div>

        {/* Logo Picker */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#1a2b1d] mb-2">
            LOGO <span className="text-gray-400 font-semibold">(OPTIONAL)</span>
          </label>
          <div className="flex flex-wrap gap-2.5">
            {LOGO_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                id={`logo-${emoji}`}
                onClick={() => setSelectedLogo(emoji)}
                className={`w-11 h-11 rounded-xl text-lg flex items-center justify-center transition-all ${
                  selectedLogo === emoji
                    ? "bg-[#eaf2ec] border-2 border-[#5d7f6d] scale-105"
                    : "bg-[#f8faf8] border border-gray-200 hover:bg-gray-100"
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        {/* Submit */}
        <button
          id="create-workspace-btn"
          type="submit"
          disabled={!name.trim() || isLoading}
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
              CONTINUE
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}
