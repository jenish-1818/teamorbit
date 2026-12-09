import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import LoginPage from "./LoginPage";
import NoProjectWorkspace from "./NoProjectWorkspace";
import Onboarding from "./Onboarding";
import ResetPasswordPage from "./ResetPasswordPage";
import WorkspaceApp from "./WorkspaceApp";
import type { AuthState, Project, Task, User, Workspace } from "./types";

type Screen = "loading" | "auth" | "workspace" | "project" | "empty" | "app" | "reset";
const pendingInviteStorageKey = "teamorbit.pendingInvite";

function getPendingInviteToken() {
  const queryToken = new URLSearchParams(window.location.search).get("invite");
  if (queryToken && /^[\w-]{43}$/.test(queryToken)) {
    window.sessionStorage.setItem(pendingInviteStorageKey, queryToken);
    return queryToken;
  }
  const storedToken = window.sessionStorage.getItem(pendingInviteStorageKey) || "";
  return /^[\w-]{43}$/.test(storedToken) ? storedToken : "";
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [googleConfigured, setGoogleConfigured] = useState(false);
  const [passwordResetConfigured, setPasswordResetConfigured] = useState(false);
  const [authMessage, setAuthMessage] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [inviteToken, setInviteToken] = useState(getPendingInviteToken);
  const [globalError, setGlobalError] = useState("");

  const loadWorkspace = useCallback(async (
    currentUser: User,
    preferredWorkspaceId?: string,
    preferredProjectId?: string,
  ) => {
    setUser(currentUser);
    const availableWorkspaces = await api.workspaces();
    setWorkspaces(availableWorkspaces);
    if (!availableWorkspaces.length) {
      setWorkspace(null);
      setProject(null);
      setTasks([]);
      setScreen("workspace");
      return;
    }

    const currentWorkspace = availableWorkspaces.find((item) => item._id === preferredWorkspaceId) || availableWorkspaces[0];
    setWorkspace(currentWorkspace);
    const projects = await api.projects(currentWorkspace._id);
    if (!projects.length) {
      setProject(null);
      setTasks([]);
      const members = await api.workspaceMembers(currentWorkspace._id);
      const role = members.find((member) => member.id === currentUser.id)?.role;
      setScreen(currentWorkspace.owner === currentUser.id || role === "admin" ? "project" : "empty");
      return;
    }

    const currentProject = projects.find((item) => item._id === preferredProjectId) || projects[0];
    setProject(currentProject);
    setTasks(await api.tasks(currentProject._id));
    setScreen("app");
  }, []);

  const loadAuthenticatedState = useCallback(async () => {
    setGlobalError("");
    const auth: AuthState = await api.auth();
    setGoogleConfigured(auth.googleConfigured);
    setPasswordResetConfigured(auth.passwordResetConfigured);
    if (!auth.user) {
      setUser(null);
      setScreen("auth");
      return;
    }
    if (inviteToken) {
      const { workspace: invitedWorkspace } = await api.acceptInvitation(inviteToken);
      window.sessionStorage.removeItem(pendingInviteStorageKey);
      window.history.replaceState({}, "", window.location.pathname);
      setInviteToken("");
      await loadWorkspace(auth.user, invitedWorkspace._id);
      return;
    }
    await loadWorkspace(auth.user);
  }, [inviteToken, loadWorkspace]);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams(window.location.search);
    const token = query.get("reset");
    const invitation = getPendingInviteToken();
    const callback = query.get("auth");
    if (token) {
      setResetToken(token);
      setScreen("reset");
      return () => { active = false; };
    }
    if (callback === "failed") setAuthMessage("Google sign-in could not be completed. Please try again.");
    if (callback === "not-configured") setAuthMessage("Google sign-in is not configured. Add your credentials to .env.");
    if (invitation) {
      setInviteToken(invitation);
    }
    if (callback) window.history.replaceState({}, "", window.location.pathname);

    api.auth()
      .then(async (auth) => {
        if (!active) return;
        setGoogleConfigured(auth.googleConfigured);
        setPasswordResetConfigured(auth.passwordResetConfigured);
        if (auth.user && invitation) {
          const { workspace: invitedWorkspace } = await api.acceptInvitation(invitation);
          window.sessionStorage.removeItem(pendingInviteStorageKey);
          window.history.replaceState({}, "", window.location.pathname);
          setInviteToken("");
          await loadWorkspace(auth.user, invitedWorkspace._id);
        } else if (auth.user) await loadWorkspace(auth.user);
        else setScreen("auth");
      })
      .catch((reason) => {
        if (!active) return;
        setAuthMessage(reason instanceof Error ? reason.message : "Could not connect to TeamOrbit.");
        setScreen("auth");
      });

    return () => { active = false; };
  }, [loadWorkspace]);

  async function createWorkspace(name: string, logo: string) {
    const created = await api.createWorkspace(name, logo);
    setWorkspace(created);
    setWorkspaces((current) => [...current, created]);
    setScreen("project");
  }

  async function createProject(name: string, color: string) {
    if (!workspace) throw new Error("Create a workspace first.");
    const created = await api.createProject(workspace._id, name, color);
    setProject(created);
    setTasks(await api.tasks(created._id));
    setScreen("app");
  }

  async function signOut() {
    await api.logout();
    setUser(null);
    setWorkspace(null);
    setWorkspaces([]);
    setProject(null);
    setTasks([]);
    setScreen("auth");
  }

  async function selectWorkspace(workspaceId: string) {
    if (!user) return;
    try {
      await loadWorkspace(user, workspaceId);
    } catch (reason) {
      setGlobalError(reason instanceof Error ? reason.message : "Could not open this workspace.");
    }
  }

  async function openNotification(workspaceId: string, projectId: string, _taskId: string) {
    if (!user) throw new Error("Sign in to open this notification.");
    await loadWorkspace(user, workspaceId, projectId);
  }

  function finishPasswordReset() {
    window.history.replaceState({}, "", window.location.pathname);
    setResetToken("");
    setScreen("auth");
  }

  if (screen === "loading") {
    return <main className="app-loading"><span className="loading loading-spinner loading-lg" /><span>Getting your workspace ready…</span></main>;
  }

  if (screen === "reset") {
    return <ResetPasswordPage token={resetToken} onComplete={finishPasswordReset} />;
  }

  if (screen === "auth") {
    return (
      <LoginPage
        googleConfigured={googleConfigured}
        passwordResetConfigured={passwordResetConfigured}
        authMessage={authMessage}
        inviteToken={inviteToken}
        onAuthenticated={loadAuthenticatedState}
      />
    );
  }

  if (screen === "workspace" || screen === "project") {
    return (
      <Onboarding
        step={screen}
        onCreateWorkspace={createWorkspace}
        onCreateProject={createProject}
      />
    );
  }

  if (screen === "empty" && workspace) {
    return <NoProjectWorkspace workspace={workspace} workspaces={workspaces} onSelectWorkspace={selectWorkspace} onSignOut={signOut} onError={setGlobalError} />;
  }

  if (!user || !workspace || !project) {
    return <main className="app-loading">Preparing your workspace…</main>;
  }

  return (
    <>
      {globalError && <div className="global-error" role="alert">{globalError}</div>}
      <WorkspaceApp
        user={user}
        workspace={workspace}
        workspaces={workspaces}
        project={project}
        tasks={tasks}
        onTasksChange={setTasks}
        onProjectChange={setProject}
        onSelectWorkspace={selectWorkspace}
        onOpenNotification={openNotification}
        onNewProject={() => setScreen("project")}
        onSignOut={signOut}
        onError={setGlobalError}
      />
    </>
  );
}
