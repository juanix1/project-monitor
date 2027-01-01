import { useMemo, useState } from "react";
import {
  Activity, Bell, Blocks, CheckCircle2, ChevronDown, CircleHelp,
  Clock3, GitBranch, GitCommitHorizontal, Github, LayoutDashboard,
  ListTodo, Menu, Plus, Search, Settings2, ShieldCheck, Sparkles,
  Workflow, X
} from "lucide-react";

type Project = {
  name: string;
  repo: string;
  description: string;
  color: string;
  initials: string;
  status: "Awaiting connection" | "Needs setup";
};

const projects: Project[] = [
  { name: "Retail POS System", repo: "retail-pos-system", description: "Point of sale and inventory for shops and minimarts", color: "blue", initials: "RP", status: "Awaiting connection" },
  { name: "Restaurant POS System", repo: "restaurant-pos-system", description: "Restaurant, café, hotel and kitchen operations", color: "orange", initials: "RS", status: "Awaiting connection" },
  { name: "Wholesale POS System", repo: "wholesale-pos-system", description: "Bulk sales, purchasing, stock and customer credit", color: "purple", initials: "WP", status: "Awaiting connection" },
  { name: "Call Centre + WhatsApp", repo: "call-centre-whatsapp", description: "Customer conversations, agent queues and follow-ups", color: "green", initials: "CW", status: "Awaiting connection" },
  { name: "Document Management", repo: "document-management-system", description: "Secure document storage, approvals and versioning", color: "cyan", initials: "DM", status: "Awaiting connection" },
  { name: "Project Management", repo: "project-management-system", description: "Projects, tasks, milestones and team collaboration", color: "pink", initials: "PM", status: "Awaiting connection" },
  { name: "Accounting Management", repo: "accounting-management-system", description: "Double-entry accounting and financial reporting", color: "orange", initials: "AM", status: "Awaiting connection" },
  { name: "HR Management", repo: "hr-management-system", description: "Employee records, leave, attendance and recruitment", color: "blue", initials: "HR", status: "Awaiting connection" }
];

const navItems = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Projects", icon: Blocks },
  { label: "Activity", icon: Activity },
  { label: "Tasks & milestones", icon: ListTodo }
];

export default function App() {
  const [active, setActive] = useState("Overview");
  const [query, setQuery] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [showConnect, setShowConnect] = useState(false);
  const filtered = useMemo(() => projects.filter(p =>
    `${p.name} ${p.repo} ${p.description}`.toLowerCase().includes(query.toLowerCase())
  ), [query]);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="brand"><div className="brand-mark"><Workflow size={21}/></div><span>project<span className="brand-light">monitor</span></span><button className="mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={18}/></button></div>
        <div className="workspace-label">WORKSPACE</div>
        <div className="workspace"><div className="workspace-avatar">J</div><div><strong>Julius' workspace</strong><small>Personal command centre</small></div><ChevronDown size={15}/></div>
        <nav>{navItems.map(item => { const Icon = item.icon; return <button key={item.label} className={active === item.label ? "nav-item active" : "nav-item"} onClick={() => {setActive(item.label); setMobileNav(false);}}><Icon size={18}/><span>{item.label}</span>{item.label === "Projects" && <span className="nav-count">{projects.length}</span>}</button>; })}</nav>
        <div className="sidebar-bottom"><div className="connection-card"><div className="connection-icon"><Github size={17}/></div><div><strong>GitHub connection</strong><small>Setup required</small></div><span className="status-dot amber"/></div><button className="nav-item" onClick={() => setShowConnect(true)}><Settings2 size={18}/>Integrations</button><button className="nav-item"><CircleHelp size={18}/>Help & feedback</button><div className="profile"><div className="profile-avatar">JO</div><div><strong>Julius Othiambo</strong><small>Project owner</small></div><ChevronDown size={15}/></div></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><button className="menu-button" onClick={() => setMobileNav(true)} aria-label="Open menu"><Menu size={20}/></button><div className="breadcrumb">Workspace <span>/</span> <strong>{active}</strong></div><div className="top-actions"><span className="sync-label"><span className="status-dot amber"/> Setup in progress</span><button className="icon-button" aria-label="Notifications"><Bell size={18}/></button><div className="top-avatar">JO</div></div></header>
        <div className="page-wrap">
          <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> YOUR DEVELOPMENT HQ</div><h1>Good to see you, Julius.</h1><p>One place to see what's happening across your projects.</p></div><button className="primary-button" onClick={() => setShowConnect(true)}><Plus size={17}/> Connect GitHub</button></section>

          <section className="setup-banner"><div className="setup-symbol"><ShieldCheck size={22}/></div><div className="setup-copy"><strong>Your command centre is taking shape</strong><p>Connect GitHub and Firebase to turn on live project tracking. The repositories below are a starter list, not live activity yet.</p></div><button onClick={() => setShowConnect(true)}>Continue setup <span>→</span></button></section>

          <section className="stats-grid">
            <Stat icon={<Blocks size={18}/>} label="Projects listed" value={String(projects.length)} note="Starter workspace list" />
            <Stat icon={<GitCommitHorizontal size={18}/>} label="Commits tracked" value="—" note="Waiting for GitHub" />
            <Stat icon={<CheckCircle2 size={18}/>} label="Tasks completed" value="—" note="No milestones recorded" />
            <Stat icon={<Workflow size={18}/>} label="Deployments" value="—" note="Vercel not connected" />
          </section>

          <section className="content-grid">
            <div className="panel projects-panel"><div className="panel-heading"><div><h2>Projects</h2><p>Your development portfolio</p></div><button className="subtle-button" onClick={() => setActive("Projects")}>View all <span>→</span></button></div><div className="search-box"><Search size={16}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search projects or repositories..." /></div><div className="project-list">{filtered.map(project => <div className="project-row" key={project.repo}><div className={`project-icon ${project.color}`}>{project.initials}</div><div className="project-info"><strong>{project.name}</strong><span><Github size={12}/> {project.repo}</span><small>{project.description}</small></div><div className="project-status"><span className="status-dot amber"/>{project.status}</div><button className="row-more" aria-label={`Open ${project.name}`}>···</button></div>)}{filtered.length === 0 && <div className="empty-state">No projects match that search.</div>}</div></div>
            <div className="right-column"><div className="panel activity-panel"><div className="panel-heading"><div><h2>Recent activity</h2><p>Across connected repositories</p></div><Activity size={17} className="muted-icon"/></div><div className="empty-activity"><div className="empty-icon"><GitBranch size={21}/></div><strong>No activity yet</strong><p>Commits, pull requests, issues and merges will appear here after GitHub is connected.</p></div></div><div className="panel milestones-panel"><div className="panel-heading"><div><h2>Milestones</h2><p>Progress you can verify</p></div><Clock3 size={17} className="muted-icon"/></div><div className="milestone-empty"><ListTodo size={17}/><span>No milestones created yet.</span></div><p className="hint">GitHub activity won't automatically mark a feature complete. Milestones will track confirmed work.</p></div></div>
          </section>
          <footer><span>Project Monitor <span className="footer-dot">·</span> Personal workspace</span><span>Built to keep your projects moving.</span></footer>
        </div>
      </main>

      {showConnect && <div className="modal-backdrop" onClick={() => setShowConnect(false)}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setShowConnect(false)} aria-label="Close"><X size={18}/></button><div className="modal-icon"><Github size={22}/></div><h2>Connect your GitHub</h2><p>Next we'll authorize Project Monitor to read your repositories and activity. This starter screen is not connected to GitHub yet.</p><div className="modal-note"><ShieldCheck size={17}/> Your repository list and activity will be read using an authorized integration. No access token will be stored in frontend code.</div><button className="primary-button full-button" onClick={() => setShowConnect(false)}>Got it</button></div></div>}
    </div>
  );
}

function Stat({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string; note: string }) {
  return <div className="stat-card"><div className="stat-top"><span>{label}</span><div className="stat-icon">{icon}</div></div><strong>{value}</strong><small>{note}</small></div>;
}