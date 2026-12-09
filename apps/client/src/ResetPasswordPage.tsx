import { useState, type FormEvent } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { api } from "./api";

export default function ResetPasswordPage({ token, onComplete }: { token: string; onComplete: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Your passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await api.resetPassword(token, password);
      setDone(true);
      setError(result.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reset password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="reset-page">
      <section className="reset-card">
        <a className="teamorbit-wordmark" href="/"><img className="brand-logo" src="/logo-dark.png" alt="" width={36} height={28} /><span>team<span>orbit</span></span></a>
        <div className="reset-icon"><LockKeyhole size={22} /></div>
        <h1>{done ? "Password updated" : "Choose a new password"}</h1>
        {error && <div className={done ? "notice notice-success" : "notice notice-error"} role="status">{error}</div>}
        {!done && (
          <form className="auth-form" onSubmit={submit}>
            <label className="field-label" htmlFor="new-password">NEW PASSWORD</label>
            <div className="input-wrap"><LockKeyhole size={17} /><input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} required placeholder="At least 8 characters" /></div>
            <label className="field-label" htmlFor="confirm-password">CONFIRM PASSWORD</label>
            <div className="input-wrap"><LockKeyhole size={17} /><input id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={confirm} onChange={(event) => setConfirm(event.target.value)} required placeholder="Re-enter your password" /></div>
            <button className="primary-button" disabled={busy}>{busy ? "Updating…" : "Update password"} <ArrowLeft size={16} className="flip-arrow" /></button>
          </form>
        )}
        {done && <button className="primary-button" onClick={onComplete}>Return to sign in</button>}
      </section>
    </main>
  );
}
