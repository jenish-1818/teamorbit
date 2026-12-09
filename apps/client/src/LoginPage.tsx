import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { api } from "./api";
import GoogleMark from "./GoogleMark";

type Props = {
  googleConfigured: boolean;
  passwordResetConfigured: boolean;
  authMessage: string;
  inviteToken: string;
  onAuthenticated: () => Promise<void>;
};

const decorTasks = [
  { icon: "◷", title: "Website refresh", label: "In progress", color: "lavender" },
  { icon: "✓", title: "Launch checklist", label: "Ready for review", color: "mint" },
  { icon: "↗", title: "Plan sprint goals", label: "Coming up", color: "peach" },
];

export default function LoginPage({
  googleConfigured,
  passwordResetConfigured,
  authMessage,
  inviteToken,
  onAuthenticated,
}: Props) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(authMessage);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (mode === "signup") await api.signup(name, email, password);
      else await api.login(email, password);
      await onAuthenticated();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function requestReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await api.requestPasswordReset(email);
      setNotice(response.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not request a password reset.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-form-side">
          <a className="teamorbit-wordmark" href="/" aria-label="TeamOrbit home">
            <img className="brand-logo" src="/logo-dark.png" alt="" width={36} height={28} />
            <span>team<span>orbit</span></span>
          </a>

          <div className="auth-form-wrap">
            <div className="auth-heading">
              <span className="auth-kicker">{mode === "login" ? "WELCOME BACK" : "GET STARTED"}</span>
              <h1>{mode === "login" ? "Sign in" : "Create your account"}</h1>
              <p>{mode === "login" ? "Welcome back. Sign in to pick up where you left off." : "Bring your team’s work together in one place."}</p>
            </div>

            {error && <div className="notice notice-error" role="alert">{error}</div>}
            {notice && <div className="notice notice-success" role="status">{notice}</div>}
            {inviteToken && <div className="notice notice-info" role="status">Sign in or create an account to join this workspace.</div>}

            {!forgotOpen && (
              <>
                <a className={`google-signin ${!googleConfigured ? "is-disabled" : ""}`} href={googleConfigured ? `/auth/google${inviteToken ? `?invite=${encodeURIComponent(inviteToken)}` : ""}` : undefined} aria-disabled={!googleConfigured} onClick={(event) => {
                  if (!googleConfigured) {
                    event.preventDefault();
                    setError("Google sign-in is not configured. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.");
                  }
                }}>
                  <GoogleMark />
                  <span>Continue with Google</span>
                  <ArrowRight size={16} className="signin-arrow" />
                </a>

                <div className="auth-divider"><span>or continue with email</span></div>
              </>
            )}

            {forgotOpen ? (
              <form className="auth-form" onSubmit={requestReset}>
                <p className="reset-intro">Enter your account email and we’ll send you a password reset link.</p>
                <label className="field-label" htmlFor="reset-email">EMAIL ADDRESS</label>
                <div className="input-wrap">
                  <Mail size={17} />
                  <input id="reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@example.com" />
                </div>
                <button className="primary-button" disabled={busy || !passwordResetConfigured}>
                  {busy ? "Sending…" : "Send reset link"} <ArrowRight size={17} />
                </button>
                {!passwordResetConfigured && <p className="config-note">Password reset requires SMTP settings in your server .env file.</p>}
                <button type="button" className="text-button centered" onClick={() => { setForgotOpen(false); setError(""); setNotice(""); }}>Back to sign in</button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={submit}>
                {mode === "signup" && (
                  <>
                    <label className="field-label" htmlFor="full-name">FULL NAME</label>
                    <div className="input-wrap">
                      <input id="full-name" type="text" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} placeholder="Your name" />
                    </div>
                  </>
                )}
                <label className="field-label" htmlFor="email">EMAIL ADDRESS</label>
                <div className="input-wrap">
                  <Mail size={17} />
                  <input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@example.com" />
                </div>
                <div className="field-row">
                  <label className="field-label" htmlFor="password">PASSWORD</label>
                  {mode === "login" && <button type="button" className="text-button" onClick={() => { setForgotOpen(true); setError(""); setNotice(""); }}>Forgot password?</button>}
                </div>
                <div className="input-wrap">
                  <LockKeyhole size={17} />
                  <input id="password" type={showPassword ? "text" : "password"} autoComplete={mode === "login" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={72} placeholder={mode === "login" ? "Enter your password" : "At least 8 characters"} />
                  <button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </div>
                <button className="primary-button" disabled={busy}>
                  {busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
                  {!busy && <ArrowRight size={17} />}
                </button>
                <p className="switch-auth">
                  {mode === "login" ? "Don’t have an account?" : "Already have an account?"}
                  <button type="button" className="text-button" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); setNotice(""); }}>
                    {mode === "login" ? "Sign up" : "Sign in"}
                  </button>
                </p>
              </form>
            )}
            <p className="auth-legal">By continuing, you agree to our <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</p>
          </div>
          <div className="auth-bottom"><span>© 2026 TeamOrbit</span><span className="privacy-lock"><LockKeyhole size={13} /> Your data stays yours</span></div>
        </div>

        <aside className="auth-showcase">
          <div className="showcase-orb orb-one" />
          <div className="showcase-orb orb-two" />
          <div className="showcase-copy">
            <div className="showcase-overline"><Sparkles size={14} /> PROJECT MANAGEMENT, SIMPLIFIED</div>
            <h2>Everything your team<br />needs to <span>ship.</span></h2>
            <p>Plan projects, track tasks, and keep everyone moving in the same direction.</p>
          </div>
          <div className="workspace-illustration">
            <div className="float-icon float-calendar">▦</div>
            <div className="float-icon float-cloud">☁</div>
            <div className="float-icon float-bolt">↯</div>
            <div className="mini-dashboard">
              <div className="mini-sidebar"><b>t.</b><i /><i /><i /><i /></div>
              <div className="mini-board">
                <div className="mini-board-head"><strong>Project overview</strong><span>•••</span></div>
                <div className="mini-columns">
                  <div><i className="mini-dot todo-dot" /> To do{decorTasks.slice(0, 1).map((task) => <MiniTask key={task.title} {...task} />)}</div>
                  <div><i className="mini-dot progress-dot" /> In progress{decorTasks.slice(1, 2).map((task) => <MiniTask key={task.title} {...task} />)}</div>
                  <div><i className="mini-dot done-dot" /> Done{decorTasks.slice(2).map((task) => <MiniTask key={task.title} {...task} />)}</div>
                </div>
              </div>
            </div>
            <div className="float-icon float-chart">↗</div>
          </div>
          <div className="showcase-caption"><span className="caption-dots"><i /><i /><i /></span> One workspace. Your whole team in sync.</div>
        </aside>
      </section>
    </main>
  );
}

function MiniTask({ title, label, color }: { title: string; label: string; color: string }) {
  return <div className={`mini-task ${color}`}><strong>{title}</strong><span>{label}</span><i /></div>;
}
