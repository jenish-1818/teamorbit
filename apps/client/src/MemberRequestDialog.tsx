import { useState, type FormEvent } from "react";
import { UserPlus, X } from "lucide-react";
import { api } from "./api";
import type { Workspace } from "./types";

type Props = {
  workspace: Workspace;
  onClose: () => void;
  onError: (message: string) => void;
};

export default function MemberRequestDialog({ workspace, onClose, onError }: Props) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api.requestMember(workspace._id, email.trim(), name.trim(), reason.trim());
      setSent(true);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Could not send this member request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="workspace-modal request-modal" role="dialog" aria-modal="true" aria-labelledby="request-member-title">
        <header>
          <div><span className="modal-icon"><UserPlus size={18} /></span><div><h2 id="request-member-title">Request someone</h2><p>An Admin must approve before they can join {workspace.name}.</p></div></div>
          <button aria-label="Close request dialog" onClick={onClose}><X size={18} /></button>
        </header>
        {sent ? <div className="request-sent"><strong>Request sent</strong><p>The workspace Admins have been notified. They must approve before this person can join.</p><button className="small-primary" onClick={onClose}>Done</button></div> : <form onSubmit={(event) => void submit(event)}>
          <label htmlFor="request-member-name">NAME</label>
          <input id="request-member-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Their name" />
          <label htmlFor="request-member-email">EMAIL</label>
          <input id="request-member-email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" />
          <label htmlFor="request-member-reason">WHY SHOULD THEY JOIN? (OPTIONAL)</label>
          <textarea id="request-member-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} placeholder="A short note for the Admin" />
          <footer><button type="button" className="modal-cancel" onClick={onClose}>Cancel</button><button className="small-primary" disabled={busy || !email.trim()}>{busy ? "Sending…" : "Send request"}</button></footer>
        </form>}
      </section>
    </div>
  );
}
