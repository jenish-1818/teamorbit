import { LogOut, PanelsTopLeft } from "lucide-react";
import Dropdown from "./Dropdown";
import type { Workspace } from "./types";

type Props = {
  workspace: Workspace;
  workspaces: Workspace[];
  onSelectWorkspace: (workspaceId: string) => void;
  onSignOut: () => Promise<void>;
  onError: (message: string) => void;
};

export default function NoProjectWorkspace({ workspace, workspaces, onSelectWorkspace, onSignOut, onError }: Props) {
  return (
    <main className="no-project-page">
      <section className="no-project-card">
        <span className="no-project-icon"><PanelsTopLeft size={24} /></span>
        <p className="onboarding-kicker">{workspace.logo} {workspace.name}</p>
        <h1>No projects yet</h1>
        <p>A workspace Admin needs to create the first project before its tasks can be viewed. Ask an Admin or switch to another workspace.</p>
        {workspaces.length > 1 && (
          <label>
            <span>SWITCH WORKSPACE</span>
            <Dropdown ariaLabel="Switch workspace" className="no-project-dropdown" value={workspace._id} onChange={onSelectWorkspace} options={workspaces.map((item) => ({ value: item._id, label: item.name }))} />
          </label>
        )}
        <button onClick={() => void onSignOut().catch((reason) => onError(reason instanceof Error ? reason.message : "Could not sign out."))}>
          <LogOut size={15} /> Sign out
        </button>
      </section>
    </main>
  );
}
