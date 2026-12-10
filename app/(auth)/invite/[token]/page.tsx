"use client";

import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Building2, CheckCircle2, UserPlus, AlertCircle, ArrowRight, Mail, Sparkles } from "lucide-react";
import { useSession, authClient } from "@/lib/auth-client";

export default function InviteAcceptancePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const { data: session, isPending: sessionLoading } = useSession();

  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);
  const [inviteData, setInviteData] = useState<{
    workspaceId: string;
    workspaceName: string;
    workspaceLogo?: string;
    role: string;
    invitedEmail?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Direct First Sign-In state
  const [email, setEmail] = useState("");
  const [magicLinkSending, setMagicLinkSending] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    async function fetchInvite() {
      try {
        const res = await fetch(`/api/invite/${token}`);
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Failed to load invitation");
        }
        const data = await res.json();
        setInviteData(data);
        if (data.invitedEmail) {
          setEmail(data.invitedEmail);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Invalid invitation");
      } finally {
        setLoading(false);
      }
    }
    fetchInvite();
  }, [token]);

  // Auto-accept if session is already active
  useEffect(() => {
    if (session && inviteData && !accepting) {
      handleAccept();
    }
  }, [session, inviteData]);

  const handleAccept = async () => {
    if (!session) return;

    setAccepting(true);
    try {
      const res = await fetch(`/api/invite/${token}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to accept invite");
      router.push(`/${data.workspaceId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error accepting invitation");
      setAccepting(false);
    }
  };

  const handleDirectSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || magicLinkSending) return;

    setMagicLinkSending(true);
    setAuthError("");

    try {
      const callbackURL = `${window.location.origin}/invite/${token}`;
      const { error: signInError } = await authClient.signIn.magicLink({
        email: email.trim(),
        callbackURL,
      });

      if (signInError) {
        setAuthError(signInError.message || "Failed to send magic link");
      } else {
        setMagicLinkSent(true);
      }
    } catch {
      setAuthError("Failed to send magic link. Please check your connection.");
    } finally {
      setMagicLinkSending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#0a0c13] text-[#e2e8f0]">
      <div className="w-full max-w-md bg-[#131622] border border-[#242b3e] rounded-3xl p-8 shadow-2xl text-center space-y-6">
        {/* TeamOrbit Logo */}
        <div className="flex justify-center">
          <Image
            src="/logo-green.png"
            alt="TeamOrbit"
            width={48}
            height={48}
            className="h-10 w-auto object-contain"
          />
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-[#10b981] border-t-transparent animate-spin" />
            <p className="text-xs text-[#94a3b8]">Loading invitation details...</p>
          </div>
        ) : error ? (
          <div className="py-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-[#ef4444]/15 border border-[#ef4444]/30 flex items-center justify-center mx-auto text-[#ef4444]">
              <AlertCircle size={24} />
            </div>
            <h2 className="text-lg font-bold text-white">Invitation Error</h2>
            <p className="text-xs text-[#94a3b8]">{error}</p>
            <button
              onClick={() => router.push("/login")}
              className="px-4 py-2 bg-[#1e2334] hover:bg-[#282f44] text-xs font-semibold rounded-xl text-white transition-colors"
            >
              Go to Login
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Workspace Banner */}
            <div className="space-y-2">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#10b981] to-[#059669] flex items-center justify-center mx-auto text-white text-2xl font-bold shadow-lg">
                {inviteData?.workspaceName.charAt(0).toUpperCase()}
              </div>
              <h2 className="text-xl font-bold text-white">
                You&apos;ve been invited!
              </h2>
              <p className="text-xs text-[#94a3b8] leading-relaxed">
                You have been invited to join{" "}
                <strong className="text-white font-semibold">{inviteData?.workspaceName}</strong> as a{" "}
                <span className="capitalize font-semibold text-[#10b981]">{inviteData?.role}</span>.
              </p>
            </div>

            {/* Authenticated user accepting */}
            {session ? (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-[#1a1e2d] border border-[#262e42] flex items-center justify-center gap-2 text-xs text-[#94a3b8]">
                  <span>Signing in as</span>
                  <strong className="text-white">{session.user.email}</strong>
                </div>

                <button
                  onClick={handleAccept}
                  disabled={accepting}
                  className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#10b981] hover:bg-[#059669] text-white font-bold text-sm rounded-xl shadow-lg transition-all disabled:opacity-50"
                >
                  {accepting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Opening Workspace...</span>
                    </>
                  ) : (
                    <>
                      <span>Accept Invitation & Open Workspace</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </div>
            ) : magicLinkSent ? (
              /* Sent magic link state */
              <div className="p-5 bg-[#10b981]/10 border border-[#10b981]/30 rounded-2xl space-y-3 text-center">
                <div className="w-12 h-12 rounded-full bg-[#10b981]/20 flex items-center justify-center mx-auto text-[#10b981]">
                  <CheckCircle2 size={24} />
                </div>
                <h3 className="text-sm font-bold text-white">Magic Link Sent!</h3>
                <p className="text-xs text-[#94a3b8] leading-relaxed">
                  We sent a link to <strong className="text-white">{email}</strong>. Click it in your email to accept and directly enter <strong className="text-white">{inviteData?.workspaceName}</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => setMagicLinkSent(false)}
                  className="text-xs text-[#10b981] hover:underline pt-2 block mx-auto"
                >
                  Use a different email
                </button>
              </div>
            ) : (
              /* Direct First Sign-In Form (No onboarding!) */
              <form onSubmit={handleDirectSignIn} className="space-y-4 text-left">
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#94a3b8]">
                    Your Email Address
                  </label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3.5 top-3 text-[#64748b]" />
                    <input
                      type="email"
                      required
                      placeholder="you@company.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-3 py-2.5 bg-[#181c2b] border border-[#272f44] rounded-xl text-xs text-white placeholder-[#64748b] outline-none focus:border-[#10b981] transition-colors"
                    />
                  </div>
                </div>

                {authError && (
                  <div className="p-2.5 rounded-xl bg-[#ef4444]/15 border border-[#ef4444]/30 text-xs text-[#ef4444]">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={magicLinkSending || !email.trim()}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-[#10b981] hover:bg-[#059669] text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all disabled:opacity-50"
                >
                  {magicLinkSending ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Sending Sign-In Link...</span>
                    </>
                  ) : (
                    <>
                      <span>Accept Invitation & Sign In</span>
                      <ArrowRight size={14} />
                    </>
                  )}
                </button>

                <p className="text-[11px] text-[#64748b] text-center pt-1">
                  You will be added to <strong>{inviteData?.workspaceName}</strong> immediately after signing in.
                </p>
              </form>
            )}

            <button
              onClick={() => router.push("/")}
              className="w-full py-2 text-xs text-[#64748b] hover:text-[#94a3b8] transition-colors"
            >
              Return to Home
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
