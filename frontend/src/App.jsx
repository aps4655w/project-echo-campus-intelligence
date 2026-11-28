import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, AlertTriangle, ArrowDownRight, ArrowUpRight, Bell, Building2,
  Check, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3,
  Droplets, FileText, Filter, Home, Layers3, Lightbulb, LoaderCircle,
  MapPin, Menu, MessageSquareText, MoreHorizontal, Network, Plus, RefreshCw,
  Search, Send, ShieldCheck, Sparkles, Wifi, X, Zap,
} from "lucide-react";
import { api } from "./api.js";

const NAV = [
  { id: "overview", label: "Overview", Icon: Home },
  { id: "incidents", label: "Incidents", Icon: Layers3 },
  { id: "reports", label: "Reports", Icon: FileText },
  { id: "trends", label: "Trends & signals", Icon: Activity },
];
const CATEGORIES = ["Auto", "Network", "Electrical", "Water", "Facilities", "Safety", "Other"];
const STATUS = ["Open", "In progress", "Resolved"];

function relative(date) {
  const hours = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 3600000));
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
function dateLabel(date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date(date));
}
function tone(value) { return String(value || "low").toLowerCase().replaceAll(" ", "-"); }
function classNames(...items) { return items.filter(Boolean).join(" "); }

function CategoryIcon({ category, size = 16 }) {
  const Icon = category === "Network" ? Wifi : category === "Electrical" ? Zap : category === "Water" ? Droplets : category === "Safety" ? ShieldCheck : Building2;
  return <Icon size={size} strokeWidth={1.8} />;
}

export default function App() {
  const [page, setPage] = useState("overview");
  const [data, setData] = useState(null);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All status");
  const [priorityFilter, setPriorityFilter] = useState("All priority");
  const [categoryFilter, setCategoryFilter] = useState("All categories");

  const load = useCallback(async (quiet = false) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    try {
      const [dashboard, status] = await Promise.all([api.dashboard(), api.health()]);
      setData(dashboard); setHealth(status); setError("");
    } catch (err) { setError(err.message || "ECHO could not reach its report database."); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); const timer = setInterval(() => load(true), 10000); return () => clearInterval(timer); }, [load]);
  useEffect(() => { const refresh = () => load(true); window.addEventListener("focus", refresh); return () => window.removeEventListener("focus", refresh); }, [load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3600); return () => clearTimeout(t); }, [toast]);

  const incidents = data?.incidents || [];
  const reports = data?.reports || [];
  const openIncidents = incidents.filter((item) => item.status !== "Resolved");
  const filteredIncidents = useMemo(() => incidents.filter((item) => {
    const matchesText = `${item.title} ${item.building} ${item.category}`.toLowerCase().includes(query.toLowerCase());
    return matchesText && (statusFilter === "All status" || item.status === statusFilter) &&
      (priorityFilter === "All priority" || item.priority === priorityFilter) &&
      (categoryFilter === "All categories" || item.category === categoryFilter);
  }), [incidents, query, statusFilter, priorityFilter, categoryFilter]);
  const filteredReports = useMemo(() => reports.filter((item) => {
    return `${item.text} ${item.building} ${item.category}`.toLowerCase().includes(query.toLowerCase()) &&
      (statusFilter === "All status" || item.status === statusFilter) &&
      (categoryFilter === "All categories" || item.category === categoryFilter);
  }), [reports, query, statusFilter, categoryFilter]);

  async function submitReport(payload) {
    await api.submitReport(payload);
    setReportOpen(false); setToast("Report added to the campus feed"); await load(true);
  }

  async function changeStatus(incident, status) {
    const change = (key) => api.updateIncidentStatus(incident.id, status, key);
    try { await change(sessionStorage.getItem("echoAdminKey") || ""); }
    catch (firstError) {
      if (!String(firstError.message).toLowerCase().includes("admin") && !String(firstError.message).toLowerCase().includes("access code")) throw firstError;
      const key = window.prompt("Enter the campus admin access code to update this incident.");
      if (key === null) return;
      sessionStorage.setItem("echoAdminKey", key);
      try { await change(key); } catch (err) { sessionStorage.removeItem("echoAdminKey"); throw err; }
    }
    setToast(`Incident marked ${status.toLowerCase()}`); setSelected(null); await load(true);
  }

  const today = dateLabel(new Date());
  const onPage = (id) => { setPage(id); setQuery(""); setStatusFilter("All status"); setPriorityFilter("All priority"); setCategoryFilter("All categories"); setSelected(null); };

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Activity size={20} strokeWidth={2.5} /></span><span className="brand-name">echo<span className="brand-dot">.</span></span><span className="brand-version">2.0</span></div>
      <div className="workspace-label">CAMPUS WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {NAV.map(({ id, label, Icon }) => <button key={id} className={classNames("nav-item", page === id && "active")} onClick={() => onPage(id)}>
          <Icon size={18} strokeWidth={1.9} /><span>{label}</span>{id === "incidents" && openIncidents.length > 0 && <span className="nav-count">{openIncidents.length}</span>}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sync-card"><span className="sync-dot" /><div><b>{health?.storage === "firestore" ? "Workspace synced" : "Demo workspace"}</b><small>{health?.storage === "firestore" ? "Updates across devices" : "Local data on this device"}</small></div><ChevronRight size={15} /></div>
        <div className="profile"><div className="avatar">EH</div><div className="profile-name"><b>Campus team</b><small>Admin workspace</small></div><MoreHorizontal size={19} className="muted-icon" /></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><span className="brand-mark"><Activity size={18} /></span><span className="brand-name">echo<span className="brand-dot">.</span></span></div>
        <div className="breadcrumb"><span>Campus</span><ChevronRight size={14} /><b>{NAV.find((n) => n.id === page)?.label || "Overview"}</b></div>
        <div className="top-actions"><div className="today-label">{today}</div><button className="icon-button refresh-button" title="Refresh data" onClick={() => load(true)}><RefreshCw size={17} className={refreshing ? "spin" : ""} /></button><button className="icon-button notification-button" title="Updates refresh automatically"><Bell size={17} /><i /></button><button className="top-report-button" onClick={() => setReportOpen(true)}><Plus size={17} /> <span>New report</span></button></div>
      </header>

      {error && <div className="error-banner"><AlertTriangle size={18} /><div><b>Could not load the shared campus feed</b><span>{error}</span></div><button onClick={() => load()}><RefreshCw size={14} /> Retry</button></div>}
      {data?.demo_data && <div className="demo-banner"><Sparkles size={15} /><span>Sample workspace · these reports are synthetic. Add a report to start your campus dataset.</span><span className="demo-badge">DEMO DATA</span></div>}

      <div className="page-wrap">
        {loading && !data ? <LoadingState error={error} onRetry={() => load()} /> : !data ? <SetupState error={error} onRetry={() => load()} /> : <>
          {page === "overview" && <Overview data={data} health={health} incidents={incidents} openIncidents={openIncidents} onSelect={setSelected} onNavigate={onPage} onReport={() => setReportOpen(true)} refreshing={refreshing} />}
          {page === "incidents" && <IncidentPage incidents={filteredIncidents} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} priorityFilter={priorityFilter} setPriorityFilter={setPriorityFilter} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} onSelect={setSelected} />}
          {page === "reports" && <ReportsPage reports={filteredReports} query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} />}
          {page === "trends" && <TrendsPage data={data} incidents={incidents} />}
        </>}
      </div>
      <footer className="page-footer"><span><span className="footer-dot" />ECHO is listening</span><span>Similarity flags are leads for review, not proof of a shared cause.</span></footer>
    </main>

    <nav className="mobile-nav" aria-label="Mobile navigation">
      {NAV.map(({ id, label, Icon }) => <button key={id} className={classNames(page === id && "active")} onClick={() => onPage(id)}><Icon size={19} /><span>{id === "trends" ? "Trends" : label}</span></button>)}
    </nav>
    {reportOpen && <ReportModal onClose={() => setReportOpen(false)} onSubmit={submitReport} />}
    {selected && <IncidentDrawer incident={selected} onClose={() => setSelected(null)} onStatus={changeStatus} />}
    {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
  </div>;
}

function LoadingState({ error, onRetry }) {
  return <div className="loading-state"><span className="loader-ring"><LoaderCircle size={25} className="spin" /></span><b>{error ? "Connecting to campus data…" : "Preparing the campus picture…"}</b><span>{error || "Finding related reports and calculating priority signals."}</span>{error && <button className="button-secondary" onClick={onRetry}>Try again</button>}</div>;
}
function SetupState({ error, onRetry }) {
  return <div className="setup-state"><div className="setup-icon"><Network size={24} /></div><div className="eyebrow">WORKSPACE CONNECTION</div><h2>The report database needs a connection</h2><p>{error || "Connect the shared database to start the campus feed."}</p><button className="button-primary" onClick={onRetry}><RefreshCw size={15} /> Retry connection</button><small>For the local demo, start the API with <code>uvicorn main:app --reload --port 8000</code>.</small></div>;
}

function Overview({ data, health, incidents, openIncidents, onSelect, onNavigate, onReport, refreshing }) {
  const m = data.metrics;
  const trend = data.trend;
  const hot = Object.entries(incidents.filter((i) => i.status !== "Resolved").reduce((acc, item) => { acc[item.building] = (acc[item.building] || 0) + item.report_count; return acc; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const maxHot = Math.max(1, ...hot.map(([, count]) => count));
  return <>
    <section className="welcome-row"><div><div className="eyebrow">CAMPUS PULSE <span className="pulse-line" /></div><h1>Your campus, in focus.</h1><p className="welcome-copy">ECHO connects reports that may point to a bigger issue.</p></div><div className="welcome-right"><span className="last-updated"><span className="live-dot" />{refreshing ? "Updating" : "Live refresh · 10 sec"}</span><button className="button-primary" onClick={onReport}><Plus size={17} /> Report a problem</button></div></section>
    <section className="metrics-grid" aria-label="Campus summary">
      <Metric title="Reports received" value={m.reports} detail="Across your campus" icon={MessageSquareText} toneName="mint" />
      <Metric title="Active incidents" value={m.active_incidents} detail="Need follow-up" icon={Activity} toneName="blue" />
      <Metric title="Priority signals" value={m.high_priority} detail="High or critical" icon={AlertTriangle} toneName="amber" />
      <Metric title="Locations affected" value={m.locations} detail="Distinct campus zones" icon={MapPin} toneName="lilac" />
    </section>

    <section className="content-grid main-content-grid">
      <div className="surface incident-surface">
        <div className="section-heading"><div><div className="eyebrow">WHAT NEEDS ATTENTION</div><h2>Priority incidents <span className="heading-count">{openIncidents.length}</span></h2></div><button className="text-button" onClick={() => onNavigate("incidents")}>All incidents <ChevronRight size={16} /></button></div>
        {openIncidents.length ? <div className="incident-list">{openIncidents.slice(0, 4).map((item) => <IncidentRow key={item.id} incident={item} onClick={() => onSelect(item)} />)}</div> : <EmptyState title="No open incidents" text="New reports will show up here when ECHO finds a signal." />}
        <button className="surface-link" onClick={() => onNavigate("incidents")}>View incident board <ArrowUpRight size={15} /></button>
      </div>
      <div className="surface hotspots-surface">
        <div className="section-heading"><div><div className="eyebrow">WHERE REPORTS ARE CLUSTERING</div><h2>Campus hotspots</h2></div><MapPin size={18} className="heading-icon" /></div>
        <p className="surface-subtitle">Report volume by active location</p>
        {hot.length ? <div className="hotspot-list">{hot.map(([building, count], i) => <div className="hotspot-row" key={building}><div className="hotspot-marker" data-tone={i % 3}><MapPin size={15} /></div><div className="hotspot-info"><div className="hotspot-label"><b>{building}</b><span>{count} reports</span></div><div className="hotspot-track"><span style={{ width: `${(count / maxHot) * 100}%` }} /></div></div></div>)}</div> : <EmptyState title="No location signals yet" text="Add locations to reports to see hotspots." />}
        <div className="map-note"><span className="map-note-icon"><CircleHelp size={14} /></span>Zone view uses reported building names, not GPS coordinates.</div>
      </div>
    </section>

    <section className="content-grid lower-content-grid">
      <div className="surface pulse-surface"><div className="section-heading"><div><div className="eyebrow">LAST 30 DAYS</div><h2>Report pulse</h2></div><span className={classNames("trend-tag", tone(trend.signal))}>{trend.signal === "Rising" ? <ArrowUpRight size={14} /> : trend.signal === "Easing" ? <ArrowDownRight size={14} /> : <Activity size={14} />}{trend.change_pct == null ? "Estimate paused" : `${trend.change_pct > 0 ? "+" : ""}${trend.change_pct}%`}</span></div><PulseChart values={trend.buckets} labels={trend.bucket_labels} /><div className="chart-caption"><span><i className="legend-dot" /> Reports received</span><span>{trend.message}</span></div></div>
      <div className="surface insight-surface"><div className="insight-heading"><span className="insight-icon"><Sparkles size={17} /></span><div><div className="eyebrow">ECHO INSIGHT</div><h2>A pattern worth a look</h2></div></div><div className="insight-rule" /><p>{topInsight(openIncidents, trend)}</p><button className="text-button" onClick={() => onNavigate("trends")}>Explore signals <ChevronRight size={16} /></button><div className="insight-foot"><ShieldCheck size={14} />Suggested relationship · verify with campus staff</div></div>
    </section>
    <div className="data-footnote"><span><ShieldCheck size={14} />{health?.storage === "firestore" ? "Shared Firestore workspace" : "Local SQLite workspace"}</span><span>Forecasts are estimates and need enough history to be shown.</span></div>
  </>;
}

function topInsight(incidents, trend) {
  const group = incidents.filter((i) => i.report_count > 1 && i.status !== "Resolved").sort((a, b) => b.report_count - a.report_count)[0];
  if (group) return `${group.report_count} separate reports point to a possible ${group.category.toLowerCase()} issue around ${group.building}. Check whether they share a cause before dispatching a repair.`;
  return trend.enough_history ? trend.message : "ECHO is still collecting reports. Add dates and locations to help the system spot repeat issues.";
}

function Metric({ title, value, detail, icon: Icon, toneName }) {
  return <div className="metric-card"><div className="metric-top"><span className="metric-label">{title}</span><span className={`metric-icon ${toneName}`}><Icon size={17} /></span></div><div className="metric-value">{value ?? "—"}</div><div className="metric-detail">{detail}</div></div>;
}

function IncidentRow({ incident, onClick }) {
  return <button className="incident-row" onClick={onClick}>
    <span className={`issue-icon ${tone(incident.category)}`}><CategoryIcon category={incident.category} size={17} /></span>
    <span className="incident-main"><span className="incident-title">{incident.title}</span><span className="incident-meta"><MapPin size={12} />{incident.area ? `${incident.building} · ${incident.area}` : incident.building}<span className="meta-dot">·</span><Clock3 size={12} />{relative(incident.last_seen)}</span></span>
    <span className="incident-count"><b>{incident.report_count}</b><small>reports</small></span>
    <span className={`priority-pill ${tone(incident.priority)}`}>{incident.priority}</span><ChevronRight size={16} className="row-arrow" />
  </button>;
}

function PulseChart({ values = [], labels = [] }) {
  const max = Math.max(1, ...values);
  const points = values.map((v, i) => `${35 + i * 102},${130 - (v / max) * 92}`).join(" ");
  return <div className="pulse-chart"><svg viewBox="0 0 570 160" role="img" aria-label="Reports over the last 30 days"><defs><linearGradient id="areaFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#86cbb5" stopOpacity=".3"/><stop offset="1" stopColor="#86cbb5" stopOpacity="0"/></linearGradient></defs><line x1="28" y1="38" x2="545" y2="38" className="chart-grid"/><line x1="28" y1="84" x2="545" y2="84" className="chart-grid"/><line x1="28" y1="130" x2="545" y2="130" className="chart-grid"/><polygon points={`35,130 ${points} ${35 + Math.max(0, values.length - 1) * 102},130`} fill="url(#areaFill)"/><polyline points={points} className="chart-line"/>{values.map((v, i) => <circle key={i} cx={35 + i * 102} cy={130 - (v / max) * 92} r="4.5" className="chart-point" />)}</svg><div className="chart-xlabels">{labels.map((label) => <span key={label}>{label}</span>)}</div></div>;
}

function IncidentPage({ incidents, query, setQuery, statusFilter, setStatusFilter, priorityFilter, setPriorityFilter, categoryFilter, setCategoryFilter, onSelect }) {
  return <>
    <PageHeading eyebrow="CAMPUS SIGNALS" title="Incident board" description="Related reports are grouped so your team can investigate the pattern once." action={<span className="board-total"><span className="live-dot" />{incidents.length} incidents</span>} />
    <FilterBar query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} priorityFilter={priorityFilter} setPriorityFilter={setPriorityFilter} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} hasPriority />
    <div className="board-note"><Sparkles size={15} /><span>Each group is a <b>possible correlation</b>, based on description, location, and time. A shared root cause still needs human review.</span></div>
    <div className="surface board-surface">{incidents.length ? incidents.map((item) => <IncidentRow key={item.id} incident={item} onClick={() => onSelect(item)} />) : <EmptyState title="No incidents match those filters" text="Try a different search or clear a filter." />}</div>
    <div className="board-footer"><span>{incidents.length} matching incidents</span><span>DBSCAN groups nearby reports · single reports remain visible</span></div>
  </>;
}

function ReportsPage({ reports, query, setQuery, statusFilter, setStatusFilter, categoryFilter, setCategoryFilter }) {
  return <>
    <PageHeading eyebrow="STUDENT AND STAFF VOICE" title="Report inbox" description="Every report stays visible, including the ones ECHO has not grouped yet." action={<span className="board-total"><FileText size={15} />{reports.length} reports</span>} />
    <FilterBar query={query} setQuery={setQuery} statusFilter={statusFilter} setStatusFilter={setStatusFilter} categoryFilter={categoryFilter} setCategoryFilter={setCategoryFilter} />
    <div className="surface reports-surface">{reports.length ? reports.map((report) => <div className="report-row" key={report.id}><span className={`issue-icon ${tone(report.category)}`}><CategoryIcon category={report.category} size={16} /></span><div className="report-copy"><p>{report.text}</p><span><MapPin size={12} />{report.building}{report.area ? ` · ${report.area}` : ""}<i>·</i><Clock3 size={12} />{relative(report.created_at)}{report.is_demo && <em className="sample-tag">Sample</em>}</span></div><span className="category-chip">{report.category}</span><span className={`status-chip ${tone(report.status)}`}>{report.status}</span>{report.has_image && <a className="attachment-link" href={`/api/reports/${report.id}/image`} target="_blank" rel="noreferrer">View image</a>}</div>) : <EmptyState title="No reports found" text="Change the filters or submit the first report." />}</div>
    <div className="board-footer"><span>Anonymous reports · {reports.length} total shown</span><span>Every entry is kept in the campus feed</span></div>
  </>;
}

function TrendsPage({ data, incidents }) {
  const trend = data.trend;
  const categories = Object.entries(trend.categories || {}).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...categories.map(([, value]) => value));
  return <>
    <PageHeading eyebrow="HISTORICAL PATTERNS" title="Trends & signals" description="A clear view of repeat activity, with an explicit check on how much history is available." action={<span className={classNames("trend-tag", tone(trend.signal))}>{trend.signal}</span>} />
    <div className="trend-alert"><span className="trend-alert-icon"><Activity size={18} /></span><div><b>{trend.enough_history ? `Signal: ${trend.signal.toLowerCase()}` : "Trend estimate paused"}</b><p>{trend.message}</p></div><span className={`history-state ${trend.enough_history ? "ready" : "waiting"}`}>{trend.enough_history ? "History available" : "Needs more history"}</span></div>
    <div className="trend-grid"><div className="surface trend-chart-surface"><div className="section-heading"><div><div className="eyebrow">REPORT VOLUME</div><h2>Reports by 5-day window</h2></div><span className="small-muted">30-day view</span></div><PulseChart values={trend.buckets} labels={trend.bucket_labels} /><div className="trend-compare"><div><small>Last 15 days</small><b>{trend.recent_count}</b></div><div className="compare-divider"/><div><small>Prior 15 days</small><b>{trend.previous_count}</b></div><div className="compare-result">{trend.change_pct == null ? "—" : `${trend.change_pct > 0 ? "+" : ""}${trend.change_pct}%`}</div></div></div>
      <div className="surface category-surface"><div className="eyebrow">REPORT MIX</div><h2>Issues by category</h2><div className="category-bars">{categories.length ? categories.map(([name, count]) => <div className="category-bar-row" key={name}><div className="category-bar-label"><span><CategoryIcon category={name} size={15} />{name}</span><b>{count}</b></div><div className="category-track"><span style={{ width: `${count / max * 100}%` }} /></div></div>) : <EmptyState title="No report mix yet" text="Reports will build this view." />}</div></div></div>
    <div className="signal-list-heading"><div><div className="eyebrow">REPEAT PATTERNS</div><h2>Signals to verify</h2></div><span className="small-muted">Not confirmed root causes</span></div>
    <div className="signal-list">{incidents.filter((i) => i.report_count > 1).slice(0, 4).map((item) => <div className="signal-row" key={item.id}><span className={`issue-icon ${tone(item.category)}`}><CategoryIcon category={item.category} size={16} /></span><div><b>{item.title}</b><small>{item.report_count} related reports · {item.building} · {item.history_count} additional same-location reports</small></div><span className={`priority-pill ${tone(item.priority)}`}>{item.priority}</span></div>)}{!incidents.some((i) => i.report_count > 1) && <div className="surface"><EmptyState title="No repeat patterns yet" text="ECHO will show grouped reports here." /></div>}</div>
    <p className="model-caveat"><ShieldCheck size={15} />ECHO reports changes in submitted reports, not predicted equipment failures. A reliable forecast needs a larger, labeled history.</p>
  </>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <div className="page-heading-action">{action}</div>}</div>;
}

function FilterBar({ query, setQuery, statusFilter, setStatusFilter, priorityFilter, setPriorityFilter, categoryFilter, setCategoryFilter, hasPriority = false }) {
  return <div className="filter-bar"><label className="search-field"><Search size={17} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search reports or locations" /></label><span className="filter-divider" /><label className="select-filter"><Filter size={14} /><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>{["All status", ...STATUS].map((x) => <option key={x}>{x}</option>)}</select><ChevronDown size={13} /></label>{hasPriority && <label className="select-filter"><select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>{["All priority", "Critical", "High", "Medium", "Low"].map((x) => <option key={x}>{x}</option>)}</select><ChevronDown size={13} /></label>}<label className="select-filter"><select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>{["All categories", ...CATEGORIES.filter((x) => x !== "Auto")].map((x) => <option key={x}>{x}</option>)}</select><ChevronDown size={13} /></label></div>;
}

function IncidentDrawer({ incident, onClose, onStatus }) {
  const [insight, setInsight] = useState("");
  const [insightSource, setInsightSource] = useState("");
  const [insightLoading, setInsightLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [saving, setSaving] = useState(false);
  async function generateInsight() {
    setInsightLoading(true); setInsight("");
    try { const value = await api.explainIncident(incident.id); setInsight(value.text); setInsightSource(value.source); }
    catch (e) { setInsight(e.message); }
    finally { setInsightLoading(false); }
  }
  async function update(status) {
    setActionError(""); setSaving(true);
    try { await onStatus(incident, status); }
    catch (e) { setActionError(e.message); }
    finally { setSaving(false); }
  }
  return <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><aside className="incident-drawer" role="dialog" aria-modal="true" aria-label="Incident details"><div className="drawer-top"><span className="drawer-kicker">INCIDENT DETAIL</span><button className="icon-button" onClick={onClose} aria-label="Close details"><X size={18} /></button></div><div className="drawer-title-line"><span className={`issue-icon large ${tone(incident.category)}`}><CategoryIcon category={incident.category} size={20} /></span><span className={`priority-pill ${tone(incident.priority)}`}>{incident.priority} priority</span></div><h2>{incident.title}</h2><div className="drawer-location"><MapPin size={15} />{incident.building} · {incident.area || "Location not specified"}</div><div className="drawer-meta"><span>{incident.report_count} related {incident.report_count === 1 ? "report" : "reports"}</span><i>·</i><span>First seen {relative(incident.first_seen)}</span></div>
    {incident.suspected_correlation && <div className="correlation-note"><span className="correlation-icon"><Layers3 size={16} /></span><div><b>Possible connection detected</b><p>{incident.relationship_score == null ? "Reports share context, location, and timing." : `Mean pairwise text and location score: ${incident.relationship_score}%. This is not a probability of common cause.`}</p></div></div>}
    <div className="drawer-section"><div className="drawer-section-title"><b>Why this priority?</b><span>{incident.score}/100</span></div><div className="score-track"><span style={{ width: `${incident.score}%` }} /></div><div className="factor-list">{Object.entries(incident.factors || {}).map(([name, value]) => <div className="factor-row" key={name}><span>{name === "recurrence" ? "repeat dates" : name.replaceAll("_", " ")}</span><span className="factor-track"><i style={{ width: `${value}%` }} /></span><b>{value}%</b></div>)}</div><div className="weight-note">Starting weights are demo assumptions: severity 35%, report count 25%, earlier report dates 20%, open time 10%, core category 10%.</div><ul className="reason-list">{incident.reasons.map((reason) => <li key={reason}><Check size={13} />{reason}</li>)}</ul><p className="proxy-note">Report count is a proxy for reach; it does not measure how many students are affected.</p></div>
    <div className="drawer-section timeline-section"><div className="drawer-section-title"><b>Response status</b><span className={`status-chip ${tone(incident.status)}`}>{incident.status}</span></div><div className="status-actions">{STATUS.map((status) => <button key={status} disabled={saving || status === incident.status} onClick={() => update(status)} className={status === incident.status ? "selected" : ""}>{status === "Resolved" && <Check size={13} />}{status}</button>)}</div>{actionError && <p className="form-error">{actionError}</p>}</div>
    <div className="drawer-section insight-box"><div className="insight-heading"><span className="insight-icon"><Sparkles size={16} /></span><div><div className="eyebrow">AI EXPLANATION</div><b>What should the team check?</b></div></div>{insight ? <p>{insight}<small className="insight-source">{insightSource === "llm" ? "LLM explanation · aggregate data only" : "Rule-based explanation"}</small></p> : <p className="muted-paragraph">Ask ECHO for a short explanation using the group's summary and scoring reasons.</p>}<button className="button-secondary full-width" onClick={generateInsight} disabled={insightLoading}><Sparkles size={15} />{insightLoading ? "Preparing explanation…" : insight ? "Refresh explanation" : "Explain this signal"}</button></div>
    <div className="drawer-disclaimer"><ShieldCheck size={14} />A suspected relationship is a lead for staff review, not confirmation of a shared cause.</div></aside></div>;
}

function ReportModal({ onClose, onSubmit }) {
  const [form, setForm] = useState({ text: "", category: "Auto", building: "", area: "", severity: 3 });
  const [image, setImage] = useState(null);
  const [imageName, setImageName] = useState("");
  const [imageError, setImageError] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [drag, setDrag] = useState(false);
  const busy = saving;

  async function compressImage(file) {
    if (!file || !file.type.startsWith("image/")) throw new Error("Choose a JPG, PNG, or WEBP image.");
    const url = URL.createObjectURL(file);
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas"); canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.76, 0.62, 0.48, 0.38]) {
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
        if (blob && blob.size <= 340_000) return await new Promise((resolve) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
      }
      throw new Error("Image is too large after compression. Choose a smaller image.");
    } finally { URL.revokeObjectURL(url); }
  }
  async function pick(file) {
    setImageError("");
    try { setImage(await compressImage(file)); setImageName(file.name); }
    catch (e) { setImage(null); setImageName(""); setImageError(e.message); }
  }
  async function submit(e) {
    e.preventDefault(); setError(""); setSaving(true);
    try { await onSubmit({ ...form, severity: Number(form.severity), image_data: image, image_name: imageName || null }); }
    catch (err) { setError(err.message || "Could not save this report."); }
    finally { setSaving(false); }
  }
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="report-modal" role="dialog" aria-modal="true" aria-labelledby="report-title"><div className="modal-head"><div><div className="eyebrow">CAMPUS REPORT</div><h2 id="report-title">What needs attention?</h2><p>Your report is anonymous. Please leave out names and contact details.</p></div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
    <form onSubmit={submit}><label className="form-label">Describe the issue <span>Required</span><textarea required minLength={8} maxLength={1200} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="What happened? Include details that could help the campus team locate it." /></label><div className="form-row"><label className="form-label">Category<select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{CATEGORIES.map((category) => <option key={category} value={category}>{category === "Auto" ? "Auto detect" : category}</option>)}</select><small>Auto detect uses transparent keyword rules.</small></label><label className="form-label">Building or zone<input required maxLength={80} value={form.building} onChange={(e) => setForm({ ...form, building: e.target.value })} placeholder="e.g. AB2" /></label></div><label className="form-label">More specific location <span className="optional-label">Optional</span><input maxLength={100} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="e.g. second floor, lab 204" /></label>
    <div className="form-label severity-label">How serious is it?<div className="severity-options">{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" onClick={() => setForm({ ...form, severity: value })} className={form.severity === value ? "selected" : ""}><b>{value}</b><small>{["Low", "Minor", "Moderate", "Serious", "Urgent"][value - 1]}</small></button>)}</div></div>
    <label className={classNames("upload-zone", drag && "dragging")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}><input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} /><span className="upload-icon">{image ? <Check size={18} /> : <Plus size={18} />}</span><span><b>{imageName || "Add a photo for context"}</b><small>{image ? "Image compressed and ready to attach" : "Optional · JPG, PNG or WEBP, max 350 KB"}</small></span>{image && <button type="button" className="remove-image" onClick={(e) => { e.preventDefault(); setImage(null); setImageName(""); }}>Remove</button>}</label>{imageError && <p className="form-error">{imageError}</p>}
    <div className="privacy-hint"><ShieldCheck size={14} />Do not upload images showing faces or personal information.</div>{error && <p className="form-error">{error}</p>}<div className="modal-actions"><button type="button" className="button-secondary" disabled={busy} onClick={onClose}>Cancel</button><button type="submit" className="button-primary" disabled={busy || form.text.trim().length < 8 || !form.building.trim()}>{busy ? <><LoaderCircle size={15} className="spin" /> Sending…</> : <><Send size={15} /> Submit report</>}</button></div></form></div></div>;
}

function EmptyState({ title, text }) { return <div className="empty-state"><span><Layers3 size={19} /></span><b>{title}</b><p>{text}</p></div>; }
