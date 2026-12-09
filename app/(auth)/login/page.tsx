"use client";

import { useState, Suspense } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { Layers, ArrowRight, Mail, CheckCircle2, AlertCircle } from "lucide-react";

function LoginForm() {
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect") || searchParams.get("callbackUrl") || "/";
  const urlError = searchParams.get("error");
  const isInvite = redirectParam.includes("/invite/");

  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [error, setError] = useState(
    urlError === "INVALID_TOKEN"
      ? "The magic sign-in link is invalid or has expired. Please enter your email to request a new link."
      : urlError
      ? `Authentication error: ${urlError}`
      : ""
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || isLoading) return;

    setIsLoading(true);
    setError("");

    try {
      const callbackURL = redirectParam.startsWith("http")
        ? redirectParam
        : `${window.location.origin}${redirectParam.startsWith("/") ? redirectParam : `/${redirectParam}`}`;

      const { error: authError } = await authClient.signIn.magicLink({
        email,
        callbackURL,
      });

      if (authError) {
        setError(authError.message || "Failed to send magic link. Please try again.");
      } else {
        setIsSent(true);
      }
    } catch {
      setError("Something went wrong. Please check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* ── Left Panel ── */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5 }}
        className="flex flex-col justify-center w-full max-w-[480px] min-h-screen px-10 lg:px-14 bg-white border-r border-gray-100"
      >
        {/* Logo */}
        <div className="mb-10">
          <Link href="/" className="flex items-center gap-2.5 group">
            <Image
              src="/logo-green.png"
              alt="TeamOrbit Logo"
              width={34}
              height={26}
              className="h-7 w-auto object-contain shrink-0"
              priority
            />
            <span className="text-xl font-bold text-gray-900 tracking-tight">TeamOrbit</span>
          </Link>
        </div>

        <AnimatePresence mode="wait">
          {!isSent ? (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                {isInvite ? "Join Workspace" : "Sign in"}
              </h1>
              <p className="text-gray-500 text-[15px] mb-8 leading-relaxed">
                {isInvite
                  ? "Sign in to accept your team invitation and access your workspace."
                  : "Welcome back. Sign in to pick up where you left off."}
              </p>

              {isInvite && (
                <div className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                  <span className="text-base">✨</span>
                  <span>You&apos;ll be redirected straight into the workspace after signing in.</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Email field */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-xs font-semibold text-gray-700 uppercase tracking-widest mb-2"
                  >
                    Email Address
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    autoComplete="email"
                    className="input-brand w-full px-4 py-3.5 rounded-xl border border-gray-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/15 bg-white text-gray-900 placeholder-gray-400 text-sm font-medium outline-none transition-all shadow-sm"
                  />
                </div>

                {/* Error message */}
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 text-red-600 text-sm bg-red-50 border border-red-100 rounded-lg px-3 py-2"
                  >
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{error}</span>
                  </motion.div>
                )}

                {/* Submit button */}
                <button
                  id="send-magic-link-btn"
                  type="submit"
                  disabled={isLoading || !email}
                  className="btn-brand w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold text-sm transition-all shadow-sm shadow-emerald-600/20 active:scale-[0.99]"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Sending link…
                    </>
                  ) : (
                    <>
                      <Mail size={15} />
                      Send Magic Link
                      <ArrowRight size={14} className="ml-1" />
                    </>
                  )}
                </button>
              </form>

              <p className="text-center text-sm text-gray-500 mt-7">
                Don&apos;t have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-gray-900 underline underline-offset-2 hover:text-green-700 transition-colors"
                >
                  Sign up
                </Link>
              </p>

              <p className="text-center text-xs text-gray-400 mt-4 leading-relaxed">
                By signing in you agree to our{" "}
                <Link href="/terms" className="underline hover:text-gray-600">Terms of Service</Link>{" "}
                and{" "}
                <Link href="/privacy" className="underline hover:text-gray-600">Privacy Policy</Link>.
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="sent"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35 }}
              className="text-center"
            >
              <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
                style={{ background: "linear-gradient(135deg, rgba(74,124,89,0.12), rgba(74,124,89,0.06))" }}>
                <CheckCircle2 size={32} style={{ color: "#4a7c59" }} />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-3">Check your email</h2>
              <p className="text-gray-500 text-[15px] leading-relaxed mb-2">
                We sent a magic link to
              </p>
              <p className="font-semibold text-gray-900 text-[15px] mb-6">{email}</p>
              <p className="text-gray-400 text-sm leading-relaxed">
                Click the link in your email to sign in. The link will expire in 10 minutes.
              </p>
              <button
                onClick={() => { setIsSent(false); setEmail(""); }}
                className="mt-8 text-sm text-gray-500 hover:text-gray-800 underline underline-offset-2 transition-colors"
              >
                Use a different email
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* ── Right Hero Panel ── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.6, delay: 0.15 }}
        className="hidden lg:flex flex-1 flex-col items-center justify-center px-16 py-12 relative overflow-hidden"
        style={{ background: "linear-gradient(135deg, #e8f4ec 0%, #d4eadb 50%, #c4e0cd 100%)" }}
      >
        {/* Background decorative circles */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-20 -right-20 w-96 h-96 rounded-full opacity-20"
            style={{ background: "radial-gradient(circle, #4a7c59, transparent)" }} />
          <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full opacity-15"
            style={{ background: "radial-gradient(circle, #2d5a3d, transparent)" }} />
        </div>

        <div className="relative z-10 text-center max-w-[460px]">
          {/* Eyebrow label */}
          <p className="text-xs font-bold uppercase tracking-[3px] mb-5"
            style={{ color: "#4a7c59" }}>
            Project Management, Simplified
          </p>

          {/* Headline */}
          <h2 className="text-4xl font-extrabold leading-tight mb-8"
            style={{ color: "#1a2b1d" }}>
            Everything your team<br />needs to ship
          </h2>

          {/* Hero Illustration */}
          <motion.div
            initial={{ y: 10, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.3 }}
            className="relative"
          >
            <Image
              src="/hero-illustration.jpg"
              alt="Team collaborating with project management tools"
              width={480}
              height={360}
              className="w-full rounded-2xl"
              priority
            />
          </motion.div>

          {/* Tagline */}
          <p className="mt-8 text-[15px] leading-relaxed" style={{ color: "#3a6347" }}>
            Plan sprints, track tasks, and keep every project<br />
            moving — all in one workspace.
          </p>

          {/* Feature pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-7">
            {["Kanban Boards", "Task Lists", "Team Chat", "Time Tracking", "Sprints"].map((feat) => (
              <span
                key={feat}
                className="text-xs font-medium px-3 py-1.5 rounded-full border"
                style={{
                  background: "rgba(255,255,255,0.6)",
                  borderColor: "rgba(74,124,89,0.25)",
                  color: "#2d5a3d",
                  backdropFilter: "blur(8px)",
                }}
              >
                {feat}
              </span>
            ))}
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <div className="w-8 h-8 rounded-full border-2 border-[#10b981] border-t-transparent animate-spin" />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
