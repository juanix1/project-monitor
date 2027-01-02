import { useEffect, useMemo, useState } from "react";
import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db, firebaseConfigured } from "./lib/firebase";
import {
  Activity, AlertCircle, ArrowUpRight, Blocks, CalendarDays, CheckCircle2, CircleHelp,
  Circle, Clock3, ExternalLink, Github, GitBranch, GitCommitHorizontal,
  GitPullRequest, LayoutDashboard, ListTodo, Menu, Plus, RefreshCw, Search,
  Settings2, ShieldCheck, Sparkles, Trash2, Workflow, X, Rocket
} from "lucide-react";

type ProjectStatus = "planned" | "in_progress" | "completed" | "paused" | "review";
type GitHubRepo = {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  default_branch: string;
  updated_at: string;
  pushed_at: string;
  private: boolean;
  archived: boolean;
  stargazers_count: number;
  open_issues_count: number;
};
type ActivityEvent = {
  id: string;
  type: "commit" | "pull_request";
  title: string;
  actor: string;
  date: string;
  url: string;
  state?: string;
  repository: string;
};
type Task = {
  id: string;
  title: string;
  dueDate: string;
  repository: string;
  completed: boolean;
  createdAt: string;
};
type Deployment = {
  id: string;
  projectName: string;
  repository: string;
  state: string;
  target: string;
  url: string | null;
  createdAt: number | string;
  branch: string | null;
  commit: string | null;
};

const OWNER = "juanix1";
const STATUS_LABELS: Record<ProjectStatus, string> = {
  planned: "To do",
  in_progress: "In progress",
  completed: "Completed",
  paused: "Paused",
  review: "Needs review"
};
const STATUS_OPTIONS: ProjectStatus[] = ["planned", "in_progress", "completed", "paused", "review"];

function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function relativeDate(value?: string) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function initials(name: string) {
  return name.split(/[-_\s]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

export default function App() {
  const [active, setActive] = useState("Overview");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [mobileNav, setMobileNav] = useState(false);
  const [showIntegrations, setShowIntegrations] = useState(false);
  const [repos, setRepos] = useState<GitHubRepo[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [tasks, setTasks] = useState<Task[]>(() => readStored("pm-tasks-v1", []));
  const [statuses, setStatuses] = useState<Record<string, ProjectStatus>>(() => readStored("pm-statuses-v1", {}));
  const [access, setAccess] = useState<"authenticated" | "public-only" | "unknown">("unknown");
  const [loading, setLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastSynced, setLastSynced] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskRepo, setTaskRepo] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudError, setCloudError] = useState("");
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [deploymentConfigured, setDeploymentConfigured] = useState(false);
  const [deploymentError, setDeploymentError] = useState("");
  const [deploymentLoading, setDeploymentLoading] = useState(false);

  const loadDeployments = async () => {
    setDeploymentLoading(true);
    setDeploymentError("");
    try {
      const response = await fetch("/api/vercel");
      const payload = await response.json();
      setDeploymentConfigured(Boolean(payload.configured));
      if (!response.ok) throw new Error(payload.error || "Vercel deployment status is unavailable.");
      setDeployments(payload.deployments ?? []);
    } catch (err) {
      setDeploymentError(err instanceof Error ? err.message : "Unable to load deployment status.");
    } finally {
      setDeploymentLoading(false);
    }
  };

  const loadRepos = async () => {
    setLoading(true);
    setError("");
    try {
      let response = await fetch("/api/github?action=repos");
      if (!response.ok) {
        response = await fetch(`https://api.github.com/users/${OWNER}/repos?sort=updated&per_page=100`);
        if (!response.ok) throw new Error("GitHub could not return the repository list.");
        const publicRepos = await response.json();
        setRepos(publicRepos.filter((repo: GitHubRepo) => repo.full_name?.startsWith(`${OWNER}/`)));
        setAccess("public-only");
      } else {
        const payload = await response.json();
        setRepos(payload.repositories ?? []);
        setAccess(payload.access ?? "public-only");
      }
      setLastSynced(new Date().toISOString());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load GitHub repositories.");
    } finally {
      setLoading(false);
    }
  };

  const loadActivity = async (items: GitHubRepo[]) => {
    setActivityLoading(true);
    try {
      const recent = [...items].sort((a, b) => new Date(b.pushed_at).getTime() - new Date(a.pushed_at).getTime()).slice(0, 6);
      const batches = await Promise.all(recent.map(async repo => {
        try {
          const response = await fetch(`/api/github?action=activity&repo=${encodeURIComponent(repo.full_name)}`);
          if (response.ok) {
            const payload = await response.json();
            return payload.events ?? [];
          }
        } catch {
          // Fall through to the public GitHub endpoint for local development.
        }
        try {
          const response = await fetch(`https://api.github.com/repos/${repo.full_name}/commits?per_page=4`);
          if (!response.ok) return [];
          const commits = await response.json();
          return commits.map((item: any) => ({
            id: `commit-${item.sha}`,
            type: "commit" as const,
            title: item.commit?.message?.split("\n")[0] || "Commit",
            actor: item.author?.login || item.commit?.author?.name || "Contributor",
            date: item.commit?.author?.date || item.commit?.committer?.date,
            url: item.html_url,
            repository: repo.full_name
          }));
        } catch {
          return [];
        }
      }));
      setEvents(batches.flat().sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 18));
    } finally {
      setActivityLoading(false);
    }
  };

  useEffect(() => {
    void loadRepos();
    void loadDeployments();
  }, []);

  useEffect(() => {
    if (repos.length) void loadActivity(repos);
  }, [repos]);

  useEffect(() => {
    if (!firebaseConfigured || !auth || !db) return;
    const unsubscribe = onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);
      setCloudReady(false);
      if (!currentUser || !db) return;
      try {
        const stateRef = doc(db, "users", currentUser.uid, "workspace", "state");
        const snapshot = await getDoc(stateRef);
        if (snapshot.exists()) {
          const cloudState = snapshot.data();
          if (Array.isArray(cloudState.tasks)) setTasks(cloudState.tasks as Task[]);
          if (cloudState.statuses && typeof cloudState.statuses === "object") {
            setStatuses(cloudState.statuses as Record<string, ProjectStatus>);
          }
        } else {
          await setDoc(stateRef, { tasks, statuses, updatedAt: serverTimestamp() });
        }
        setCloudReady(true);
        setCloudError("");
      } catch {
        setCloudError("Cloud sync could not load your workspace. Check Firestore rules and Firebase configuration.");
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user || !cloudReady || !db) return;
    const stateRef = doc(db, "users", user.uid, "workspace", "state");
    void setDoc(stateRef, { tasks, statuses, updatedAt: serverTimestamp() }, { merge: true })
      .then(() => setCloudError(""))
      .catch(() => setCloudError("Cloud sync failed. Your latest changes remain saved in this browser."));
  }, [tasks, statuses, user, cloudReady]);

  const connectCloud = async () => {
    if (!auth) return;
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
      setCloudError("");
    } catch {
      setCloudError("Google sign-in was cancelled or failed. Check the authorized domains and Google provider in Firebase.");
    }
  };

  const disconnectCloud = async () => {
    if (!auth) return;
    await signOut(auth);
    setCloudReady(false);
    setUser(null);
  };

  useEffect(() => {
    localStorage.setItem("pm-tasks-v1", JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem("pm-statuses-v1", JSON.stringify(statuses));
  }, [statuses]);

  const counts = useMemo(() => ({
    total: repos.length,
    planned: repos.filter(repo => statuses[repo.full_name] === "planned").length,
    in_progress: repos.filter(repo => statuses[repo.full_name] === "in_progress").length,
    completed: repos.filter(repo => statuses[repo.full_name] === "completed").length,
    paused: repos.filter(repo => statuses[repo.full_name] === "paused").length,
    review: repos.filter(repo => !statuses[repo.full_name] || statuses[repo.full_name] === "review").length
  }), [repos, statuses]);

  const filteredRepos = useMemo(() => repos.filter(repo => {
    const text = `${repo.name} ${repo.full_name} ${repo.description ?? ""} ${repo.language ?? ""}`.toLowerCase();
    const matchesQuery = text.includes(query.toLowerCase());
    const status = statuses[repo.full_name] ?? "review";
    const matchesStatus = statusFilter === "all" || status === statusFilter;
    return matchesQuery && matchesStatus;
  }), [repos, query, statusFilter, statuses]);

  const completedTasks = tasks.filter(task => task.completed).length;

  const addTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    setTasks(current => [{
      id: String(Date.now()),
      title,
      dueDate: taskDueDate,
      repository: taskRepo,
      completed: false,
      createdAt: new Date().toISOString()
    }, ...current]);
    setTaskTitle("");
    setTaskDueDate("");
    setTaskRepo("");
  };

  const navItems = [
    { label: "Overview", icon: LayoutDashboard },
    { label: "Projects", icon: Blocks },
    { label: "Activity", icon: Activity },
    { label: "Tasks & milestones", icon: ListTodo },
    { label: "Deployments", icon: Rocket }
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Workflow size={21}/></div><span>project<span className="brand-light">monitor</span></span><button className="mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18}/></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace"><div className="workspace-avatar">J</div><div><strong>Julius' workspace</strong><small>Personal command centre</small></div><ChevronDownIcon /></div>
        <nav>{navItems.map(item => { const Icon = item.icon; return <button key={item.label} className={active === item.label ? "nav-item active" : "nav-item"} onClick={() => {setActive(item.label); setMobileNav(false);}}><Icon size={18}/><span>{item.label}</span>{item.label === "Projects" && <span className="nav-count">{repos.length}</span>}</button>; })}</nav>
        <div className="sidebar-bottom">
          <div className="connection-card"><div className="connection-icon"><Github size={17}/></div><div><strong>GitHub connection</strong><small>{access === "authenticated" ? "Private + public repos" : access === "public-only" ? "Public repositories" : "Checking connection…"}</small></div><span className={`status-dot ${access === "unknown" ? "amber" : "green"}`}/></div>
          <button className="nav-item" onClick={() => setShowIntegrations(true)}><Settings2 size={18}/>Integrations</button>
          <a className="nav-item sidebar-link" href="https://github.com/${OWNER}" target="_blank" rel="noreferrer"><CircleHelp size={18}/>GitHub profile</a>
          <div className="profile"><div className="profile-avatar">JO</div><div><strong>Julius Othiambo</strong><small>Project owner</small></div></div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar"><button className="menu-button" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{active}</strong></div><div className="top-actions"><span className="sync-label"><span className={`status-dot ${error ? "amber" : "green"}`}/> {error ? "Sync needs attention" : "GitHub sync active"}</span><button className="icon-button" onClick={() => void loadRepos()} aria-label="Refresh GitHub data" title="Refresh GitHub data"><RefreshCw size={18}/></button><div className="top-avatar">JO</div></div></header>
        <div className="page-wrap">
          <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> YOUR DEVELOPMENT HQ</div><h1>Good to see you, Julius.</h1><p>Your projects, GitHub activity and next steps in one place.</p></div><button className="primary-button" onClick={() => setShowIntegrations(true)}><Plus size={17}/> Integrations</button></section>

          {error && <section className="error-banner"><AlertCircle size={18}/><span>{error} Public GitHub data may be temporarily unavailable.</span><button onClick={() => void loadRepos()}>Try again</button></section>}
          <section className="setup-banner"><div className="setup-symbol"><ShieldCheck size={22}/></div><div className="setup-copy"><strong>{access === "authenticated" ? "GitHub is connected" : "Live public GitHub repositories are connected"}</strong><p>{access === "authenticated" ? "Your authorized GitHub repositories are syncing. Private repositories are included." : "Public repositories are syncing automatically. Add a server-side GitHub token in Vercel to include private repositories too."}</p></div><button onClick={() => setShowIntegrations(true)}>Connection details <span>→</span></button></section>

          <section className="stats-grid">
            <Stat icon={<Blocks size={18}/>} label="Repositories" value={loading ? "…" : String(counts.total)} note="Live from GitHub" />
            <Stat icon={<Clock3 size={18}/>} label="In progress" value={String(counts.in_progress)} note="Status set by you" />
            <Stat icon={<CheckCircle2 size={18}/>} label="Completed" value={String(counts.completed)} note="Verified by you" />
            <Stat icon={<ListTodo size={18}/>} label="Tasks remaining" value={String(tasks.length - completedTasks)} note={`${completedTasks} completed tasks`} />
          </section>

          {active === "Tasks & milestones" ? (
            <section className="panel tasks-panel">
              <div className="panel-heading"><div><h2>Tasks & milestones</h2><p>Keep the next steps visible and actionable.</p></div><span className="task-summary">{completedTasks}/{tasks.length} done</span></div>
              <form className="task-form" onSubmit={addTask}><input value={taskTitle} onChange={event => setTaskTitle(event.target.value)} placeholder="What needs to be done?" aria-label="Task title" required/><input type="date" value={taskDueDate} onChange={event => setTaskDueDate(event.target.value)} aria-label="Due date"/><select value={taskRepo} onChange={event => setTaskRepo(event.target.value)} aria-label="Related repository"><option value="">No project selected</option>{repos.map(repo => <option key={repo.full_name} value={repo.full_name}>{repo.name}</option>)}</select><button className="primary-button" type="submit"><Plus size={16}/> Add task</button></form>
              <div className="task-list">{tasks.map(task => <div className={`task-row ${task.completed ? "task-done" : ""}`} key={task.id}><button className="task-check" onClick={() => setTasks(current => current.map(item => item.id === task.id ? {...item, completed: !item.completed} : item))} aria-label={task.completed ? "Mark task incomplete" : "Mark task complete"}>{task.completed ? <CheckCircle2 size={19}/> : <Circle size={19}/>}</button><div className="task-copy"><strong>{task.title}</strong><small>{task.repository || "General task"}{task.dueDate ? ` · Due ${new Date(task.dueDate + "T00:00:00").toLocaleDateString()}` : ""}</small></div><button className="delete-task" onClick={() => setTasks(current => current.filter(item => item.id !== task.id))} aria-label="Delete task"><Trash2 size={16}/></button></div>)}{tasks.length === 0 && <div className="empty-state">No tasks yet. Add your next development task above.</div>}</div>
              <p className="storage-note">Tasks and project status are currently saved in this browser. Cloud sync will be enabled after Firebase is configured.</p>
            </section>
          ) : active === "Deployments" ? (
            <section className="panel activity-full"><div className="panel-heading"><div><h2>Vercel deployments</h2><p>Latest deployment status for your GitHub-linked projects.</p></div><button className="subtle-button" onClick={() => void loadDeployments()}><RefreshCw size={14}/> Refresh</button></div>{!deploymentConfigured && <div className="deployment-notice"><Workflow size={18}/><div><strong>Vercel access needs configuration</strong><p>Add VERCEL_TOKEN and VERCEL_TEAM_ID to the Project Monitor Vercel environment. Use a read-only token for the njia1 team.</p></div></div>}{deploymentError && <div className="cloud-error">{deploymentError}</div>}<DeploymentList deployments={deployments} loading={deploymentLoading}/></section>
          ) : active === "Activity" ? (
            <section className="panel activity-full"><div className="panel-heading"><div><h2>GitHub activity</h2><p>Recent commits and pull requests from your repositories.</p></div><button className="subtle-button" onClick={() => void loadActivity(repos)}><RefreshCw size={14}/> Refresh</button></div><ActivityList events={events} loading={activityLoading}/></section>
          ) : (
            <section className="content-grid">
              <div className="panel projects-panel"><div className="panel-heading"><div><h2>{active === "Projects" ? "All repositories" : "Your projects"}</h2><p>Live repository data from GitHub · Set your own project status</p></div><button className="subtle-button" onClick={() => void loadRepos()}><RefreshCw size={14}/> Sync</button></div>
                <div className="search-box"><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search projects or repositories..."/></div>
                <div className="filter-pills">{["all", "planned", "in_progress", "completed", "paused", "review"].map(filter => <button key={filter} className={statusFilter === filter ? "filter-pill selected" : "filter-pill"} onClick={() => setStatusFilter(filter)}>{filter === "all" ? "All" : STATUS_LABELS[filter as ProjectStatus]}</button>)}</div>
                <div className="project-list">{loading ? <div className="empty-state">Loading repositories from GitHub…</div> : filteredRepos.map(repo => <div className="project-row project-row-live" key={repo.full_name}><div className="project-icon blue">{initials(repo.name)}</div><div className="project-info"><strong>{repo.name.replace(/[-_]/g, " ")}</strong><span><Github size={12}/> {repo.full_name}{repo.private ? " · Private" : ""}</span><small>{repo.description || "No repository description"}{repo.language ? ` · ${repo.language}` : ""}</small></div><div className="repo-updated">{relativeDate(repo.pushed_at)}</div><select className={`stage-select stage-${statuses[repo.full_name] ?? "review"}`} value={statuses[repo.full_name] ?? "review"} onChange={event => setStatuses(current => ({...current, [repo.full_name]: event.target.value as ProjectStatus}))} aria-label={`Status for ${repo.name}`}>{STATUS_OPTIONS.map(status => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select><a className="row-open" href={repo.html_url} target="_blank" rel="noreferrer" aria-label={`Open ${repo.name} on GitHub`}><ArrowUpRight size={16}/></a></div>)}{!loading && filteredRepos.length === 0 && <div className="empty-state">No repositories match these filters.</div>}</div>
                <div className="list-footnote">{counts.review} repositories still need a status decision. Commits never mark a project complete automatically.</div>
              </div>
              <div className="right-column"><div className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Across your latest repositories</p></div><Activity size={17} className="muted-icon"/></div><ActivityList events={events.slice(0, 5)} loading={activityLoading}/><button className="subtle-button full-link" onClick={() => setActive("Activity")}>See all activity <span>→</span></button></div><div className="panel milestones-panel"><div className="panel-heading"><div><h2>Next steps</h2><p>Keep your workspace accurate</p></div><CalendarDays size={17} className="muted-icon"/></div><div className="next-step"><CheckCircle2 size={17}/><span>Review repository statuses</span></div><div className="next-step"><ShieldCheck size={17}/><span>Configure private GitHub access</span></div><div className="next-step"><Workflow size={17}/><span>Connect deployment monitoring</span></div><div className="next-step"><ListTodo size={17}/><span>Add your development tasks</span></div></div></div>
            </section>
          )}
          <footer><span>Project Monitor <span className="footer-dot">·</span> Personal workspace</span><span>{lastSynced ? `Last synced ${relativeDate(lastSynced)}` : "Waiting for first sync"}</span></footer>
        </div>
      </main>

      {showIntegrations && <div className="modal-backdrop" onClick={() => setShowIntegrations(false)}><div className="modal integration-modal" onClick={event => event.stopPropagation()}><button className="modal-close" onClick={() => setShowIntegrations(false)} aria-label="Close"><X size={18}/></button><div className="modal-icon"><Github size={22}/></div><h2>Integrations</h2><p>Project Monitor is linked to your GitHub repository. The public repository feed is live; these remaining connections need credentials in the hosting settings.</p><div className="integration-row"><Github size={18}/><div><strong>GitHub repositories</strong><small>{access === "authenticated" ? "Connected · Private and public" : "Connected · Public repositories only"}</small></div><span className="integration-state">{access === "authenticated" ? "Live" : "Partial"}</span></div><div className="integration-row"><Workflow size={18}/><div><strong>Vercel deployments</strong><small>{deploymentConfigured ? `${deployments.length} latest deployment records loaded` : "Add VERCEL_TOKEN and VERCEL_TEAM_ID in Vercel environment settings"}</small></div><span className={`integration-state ${deploymentConfigured ? "" : "pending"}`}>{deploymentConfigured ? "Live" : "Pending"}</span></div><div className="integration-row"><ShieldCheck size={18}/><div><strong>Firebase sign-in and cloud sync</strong><small>{!firebaseConfigured ? "Add Firebase web-app settings in Vercel to enable cloud sync" : user && cloudReady ? `Cloud sync active · ${user.email ?? user.displayName ?? "Signed in"}` : user ? "Signed in · loading workspace" : "Configured · sign in to sync across devices"}</small></div><span className={`integration-state ${user && cloudReady ? "" : "pending"}`}>{!firebaseConfigured ? "Setup" : user && cloudReady ? "Live" : "Ready"}</span></div>{cloudError && <div className="cloud-error">{cloudError}</div>}{firebaseConfigured && (user ? <button className="secondary-button full-button" onClick={() => void disconnectCloud()}>Disconnect cloud sync</button> : <button className="primary-button full-button" onClick={() => void connectCloud()}>Sign in with Google to enable cloud sync</button>)}<div className="modal-note"><ShieldCheck size={17}/> Never paste access tokens into this dashboard or commit them to GitHub. Add secrets through Vercel Project Settings → Environment Variables. When Firebase is configured, your project statuses and tasks sync to your private Firestore workspace.</div><button className="primary-button full-button" onClick={() => setShowIntegrations(false)}>Close</button></div></div>}
    </div>
  );
}

function ChevronDownIcon() {
  return <span className="chevron-down">⌄</span>;
}

function Stat({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon">{icon}</div></div><strong>{value}</strong><small>{note}</small></div>;
}

function DeploymentList({ deployments, loading }: { deployments: Deployment[]; loading: boolean }) {
  if (loading && deployments.length === 0) return <div className="empty-state">Checking Vercel deployments…</div>;
  if (!deployments.length) return <div className="empty-activity"><div className="empty-icon"><Rocket size={21}/></div><strong>No deployment records yet</strong><p>Once Vercel access is configured, the latest deployment for each linked repository will appear here.</p></div>;
  return <div className="deployment-list">{deployments.map(item => <div className="deployment-row" key={item.id}><div className={`deployment-state state-${item.state.toLowerCase()}`}>{item.state === "READY" ? <CheckCircle2 size={17}/> : item.state === "ERROR" ? <AlertCircle size={17}/> : <Clock3 size={17}/>}</div><div className="deployment-copy"><strong>{item.projectName}</strong><small>{item.repository} · {item.branch || item.target} · {relativeDate(typeof item.createdAt === "number" ? new Date(item.createdAt).toISOString() : item.createdAt)}</small></div><span className={`deployment-badge state-${item.state.toLowerCase()}`}>{item.state}</span>{item.url && <a className="row-open" href={item.url} target="_blank" rel="noreferrer" aria-label={`Open ${item.projectName} deployment`}><ArrowUpRight size={16}/></a>}</div>)}</div>;
}

function ActivityList({ events, loading }: { events: ActivityEvent[]; loading: boolean }) {
  if (loading && events.length === 0) return <div className="empty-state">Loading GitHub activity…</div>;
  if (!events.length) return <div className="empty-activity"><div className="empty-icon"><GitBranch size={21}/></div><strong>No recent activity</strong><p>New commits and pull requests will appear here when GitHub returns activity.</p></div>;
  return <div className="activity-list">{events.map(event => <a className="activity-row" key={event.id} href={event.url} target="_blank" rel="noreferrer"><div className="activity-type">{event.type === "commit" ? <GitCommitHorizontal size={16}/> : <GitPullRequest size={16}/>}</div><div className="activity-copy"><strong>{event.title}</strong><small>{event.repository} · {event.actor} · {relativeDate(event.date)}</small></div><ExternalLink size={13} className="activity-external"/></a>)}</div>;
}
