import { useState, type FormEvent } from "react";
import { ArrowRight, Building2, Layers3 } from "lucide-react";

const workspaceLogos = ["🚀", "🏙️", "⭐", "🎯", "💼", "🔥", "🛠️", "📈", "🎨", "🌱"];
const projectColors = ["#6366f1", "#3b82f6", "#06b6d4", "#22c55e", "#eab308", "#f97316", "#ef4444", "#ec4899", "#8b5cf6"];

type Props = {
  step: "workspace" | "project";
  onCreateWorkspace: (name: string, logo: string) => Promise<void>;
  onCreateProject: (name: string, color: string) => Promise<void>;
};

export default function Onboarding({ step, onCreateWorkspace, onCreateProject }: Props) {
  const [workspaceName, setWorkspaceName] = useState("");
  const [logo, setLogo] = useState("🚀");
  const [projectName, setProjectName] = useState("");
  const [color, setColor] = useState(projectColors[0]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (step === "workspace") await onCreateWorkspace(workspaceName.trim(), logo);
      else await onCreateProject(projectName.trim(), color);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save your details.");
    } finally {
      setBusy(false);
    }
  }

  const workspaceStep = step === "workspace";
  return (
    <main className="onboarding-page">
      <header className="onboarding-header">
        <a className="teamorbit-wordmark dark-wordmark" href="/"><img className="brand-logo" src="/logo-dark.png" alt="" width={36} height={28} /><span>team<span>orbit</span></span></a>
        <span className="onboarding-progress"><i className={workspaceStep ? "active" : "complete"} /><i className={!workspaceStep ? "active" : ""} /></span>
        <span className="onboarding-step">STEP {workspaceStep ? "1" : "2"} OF 2</span>
      </header>

      <section className="onboarding-card">
        <div className="onboarding-icon">{workspaceStep ? <Building2 size={26} /> : <Layers3 size={26} />}</div>
        <p className="onboarding-kicker">{workspaceStep ? "YOUR TEAM'S HOME" : "LET'S GET TO WORK"}</p>
        <h1>{workspaceStep ? "Create your workspace" : "Create your first project"}</h1>
        <p className="onboarding-description">
          {workspaceStep
            ? "Your workspace is your company or team's home. Everything your team works on lives here."
            : "A project is where your team's work lives — like a department or team area. You can create more later."}
        </p>

        <form onSubmit={submit}>
          {workspaceStep ? (
            <>
              <label className="onboarding-label" htmlFor="workspace-name">WORKSPACE NAME</label>
              <input id="workspace-name" className="onboarding-input" autoFocus maxLength={80} value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="e.g. TeamOrbit" required />
              <div className="onboarding-label logo-label">LOGO <span>(OPTIONAL)</span></div>
              <div className="logo-picker" role="group" aria-label="Choose a workspace logo">
                {workspaceLogos.map((item) => (
                  <button key={item} type="button" className={`logo-option ${logo === item ? "selected" : ""}`} onClick={() => setLogo(item)} aria-label={`Use ${item} as workspace logo`} aria-pressed={logo === item}>{item}</button>
                ))}
              </div>
            </>
          ) : (
            <>
              <label className="onboarding-label" htmlFor="project-name">PROJECT NAME</label>
              <div className="project-name-control">
                <span className="project-color-preview" style={{ backgroundColor: color }} />
                <input id="project-name" className="onboarding-input" autoFocus maxLength={80} value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Product, Engineering, Design" required />
              </div>
              <div className="onboarding-label color-label">COLOR</div>
              <div className="color-picker" role="group" aria-label="Choose a project color">
                {projectColors.map((item) => (
                  <button key={item} type="button" className={`color-option ${color === item ? "selected" : ""}`} style={{ backgroundColor: item }} onClick={() => setColor(item)} aria-label={`Choose color ${item}`} aria-pressed={color === item} />
                ))}
              </div>
            </>
          )}
          {error && <div className="notice notice-error onboarding-error" role="alert">{error}</div>}
          <button className="primary-button onboarding-submit" disabled={busy}>
            {busy ? "Saving…" : workspaceStep ? "Continue" : "Create project & continue"} <ArrowRight size={19} />
          </button>
        </form>
        <p className="onboarding-footnote">You can customize these details anytime.</p>
      </section>
      <footer className="onboarding-footer">© 2026 TeamOrbit <span>Built for teams that move together.</span></footer>
    </main>
  );
}
