"use client";
import { showAiVisibility } from "@/lib/release-flags";
import { LanguageSwitch, UiText, useUiLanguage } from '@/components/ui-language';
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {auditForWorkspaceRoute,workspaceHref,type WorkspaceRoute,type WorkspaceView} from "@/lib/workspace-routes";
import {PageDetails,FindingDetails} from "./resource-details";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowSquareOut,
  ArrowUpRight,
  ArrowsClockwise,
  Bell,
  CaretDown,
  CaretRight,
  ChartLineUp,
  ChartPieSlice,
  Check,
  CheckCircle,
  Clock,
  Code,
  Copy,
  DownloadSimple,
  FileText,
  Flag,
  FolderSimple,
  GearSix,
  GlobeHemisphereWest,
  Info,
  Lightbulb,
  List,
  MagnifyingGlass,
  Monitor,
  Plus,
  Question,
  Scan,
  SignOut,
  ShieldCheck,
  SlidersHorizontal,
  SpinnerGap,
  SquaresFour,
  Target,
  TrendUp,
  Warning,
  X,
  type Icon,
} from "@phosphor-icons/react";
import { toast, Toaster } from "sonner";
import { exampleAudit, exampleKeywords } from "@/lib/example";
import {
  repairPrompt,
  answerSearchContext,
  type Audit,
  type Finding,
  type User,
  type AuditConfig,
  type Project,
  type Category,
} from "@/lib/types";
import { ScoreRing } from "./score-ring";
import { HealthChart } from "./project-chart";
import { NewAudit } from "./new-audit";
import { FindingComparison } from "./finding-comparison";
import { ClientReportAccess } from "./client-report-access";
import { SeoDraftPanel } from "./seo-draft-panel";
import { ProReportTools } from "./pro-report-tools";
import { ProjectMonitoring, MonitoringChanges } from "./project-monitoring";
import { AuditInterpretation } from "./audit-interpretation";
import { GoogleSearchPanel, SearchConsoleOverview } from "./google-search-panel";
import { ReportDisclosure } from "./report-disclosure";
import { SearchAnswerObservations } from "./search-answer-observations";
import { readPromptGoogleEvidence } from "@/lib/search-console-prompt";
import { IntegrationsPanel } from "./integrations-panel";
import { PerformancePanel } from "./performance-panel";
import { LiveKeywords } from "./live-keywords";
import { SiteCatalogCompetitors } from "./site-catalog-competitors";
import { LiveCompetitors, observedCompetitors } from "./live-competitors";
import { PublicBacklinkIndex } from "./public-backlink-index";
import { BacklinkIntelligence } from "./backlink-intelligence";
import { KeywordResearch } from "./keyword-research";
import { KeywordTargetMap } from "./search-opportunity-map";
import { SearchInsights } from "./search-insights";
import { AuditV2ReportPanel } from "./audit-v2-report";
import { savedAuditState, keepLatestJob, mergeJobHistory } from "@/lib/audit-job-display";
import { comparePageSnapshots } from "@/lib/page-snapshot-comparison";
import { previousAuditV2 } from "@/lib/audit-v2-comparison";
import { auditV2PromptItems, auditV2RepairPrompt } from "@/lib/audit-v2-prompt";
import { auditV2MeasurementGaps } from "@/lib/audit-v2-coverage-gap";
import { DiscoveryFiles, PositiveSignals } from "./audit-evidence";
import { SemanticReviewPanel } from './semantic-review';
import {apiFetch} from "@/lib/api";

type View=WorkspaceView;
type PromptTool = "brief" | "drafts" | "branded";
type NavigationOptions = { selectedIds?: string[]; category?: string; search?: string; tool?: PromptTool };
const EMPTY_AUDITS:Audit[]=[];
const EMPTY_SELECTION:string[]=[];
const reportNav: { name: View; icon: Icon }[] = [
  { name: "Overview", icon: SquaresFour },
  { name: "Issues", icon: Flag },
  { name: "Pages", icon: FileText },
  { name: "Performance", icon: ChartLineUp },
  { name: "Keywords", icon: MagnifyingGlass },
  { name: "Competitors", icon: ChartPieSlice },
  { name: "Fix prompt", icon: Code },
];
const titles: Record<View, string> = {
  Projects: "Your websites, all in one place.",
  Performance: "Your page speed, measured.",
  Overview: "Your website, in focus.",
  Issues: "Find the fixes that matter.",
  Pages: "Every page. A clearer picture.",
  Keywords: "Know where you stand.",
  Competitors: "See who shares your search.",
  "Fix prompt": "From findings to fixes.",
  "Audit history": "Every scan, on the record.",
  Integrations: "Connect your evidence.",
  Settings: "Your workspace, your way.",
  "Project settings": "Project settings",
};
function Badge({ severity }: { severity: string }) {
  return (
    <span className={`badge ${severity.toLowerCase()}`}>
      <span />
      <UiText text={severity} />
    </span>
  );
}
function saveFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const emptyAudit: Audit = {
  ...exampleAudit,
  id: "empty",
  name: "Your workspace",
  url: "https://your-website.com",
  synthetic: false,
  pages: [],
  findings: [],
  scores: [],
  score: null,
  config: {
    ...exampleAudit.config,
    url: "https://your-website.com",
    keywords: [],
  },
};
function savedFindingCount(audit: Audit) {
  return audit.auditV2?.mode === 'visible' ? auditV2PromptItems(audit.auditV2).length : audit.findings.length;
}

export function Workspace({
  user,
  initialAudits = EMPTY_AUDITS,
  demo = false,
  initialAudit,
  route,
  savedProjects=[],
  initialSelected=EMPTY_SELECTION,
  initialFilters,
  promptTool: requestedPromptTool = "brief",
  onAuditUpdate,
  onHistoryUpdate,
}: {
  user?: User;
  initialAudits?: Audit[];
  demo?: boolean;
  initialAudit?:Audit;
  route?:WorkspaceRoute;
  savedProjects?:Project[];
  initialSelected?:string[];
  initialFilters?:{category?:string;search?:string};
  promptTool?: PromptTool;
  onAuditUpdate?: (audit: Audit) => void;
  onHistoryUpdate?: (audits: Audit[]) => void;
}) {
  const router=useRouter();
  const { t, language } = useUiLanguage();
  const currentRoute=route??{view:demo?'Overview':'Projects',scope:'workspace'} as WorkspaceRoute;
  const {view,scope:routeScope,resourceId:requestedResourceId}=currentRoute;
  const showAuditControls = view === "Overview";
  const showProjectIdentity = currentRoute.scope !== "workspace" || (demo && reportNav.some(item => item.name === view));
  const [audit, setAudit] = useState<Audit>(initialAudit??(demo?exampleAudit:auditForWorkspaceRoute(initialAudits,currentRoute)??emptyAudit)),
    [history, setHistory] = useState<Audit[]>(initialAudits),
    [scanConfig, setScanConfig] = useState<AuditConfig | undefined>(),
    [rerunning, setRerunning] = useState(false),
    [cancelling, setCancelling] = useState(false),
    [newOpen, setNewOpen] = useState(false),
    [mobileOpen, setMobileOpen] = useState(false),
    [projectOpen, setProjectOpen] = useState(false),
    [helpOpen, setHelpOpen] = useState(false),
    [exportOpen, setExportOpen] = useState(false),
    [notifications, setNotifications] = useState(false),
    [selected, setSelected] = useState<string[]>(initialSelected),
    [search, setSearch] = useState(initialFilters?.search??""),
    [pagesPage, setPagesPage] = useState(1),
    [severity, setSeverity] = useState("All severities"),
    [category, setCategory] = useState(initialFilters?.category??"All categories"),
    [period, setPeriod] = useState("30 days"),
    [loadingHistory, setLoadingHistory] = useState(false),
    [historyError, setHistoryError] = useState(""),
    [workspaceName, setWorkspaceName] = useState("Studio workspace");
  const [historyReady, setHistoryReady] = useState(Boolean(initialAudit));
  const v2Report = !demo && audit.auditV2?.mode === "visible" ? audit.auditV2 : undefined;
  const showV2 = Boolean(v2Report);
  const pageComparison=useMemo(()=>view==="Overview" && showV2?comparePageSnapshots(audit,history):null,[audit,history,view,showV2]);
  const refreshHistory = useCallback(async () => {
    if (demo) return;
    try {
      const r = await apiFetch("/api/audits", {cache:"no-store"});
      if (!r.ok) throw new Error("Could not load saved scans.");
      const json: {data:Audit[]} = await r.json();
      setHistory(previous=>mergeJobHistory(previous,json.data));
      onHistoryUpdate?.(json.data);
      const resolved = auditForWorkspaceRoute(json.data,{scope:routeScope,resourceId:requestedResourceId});
      if (routeScope!=="workspace") setAudit(previous=>resolved ? keepLatestJob(previous,resolved) : emptyAudit);
      else if (resolved) setAudit(current => current.id === "empty" ? resolved : current);
      setHistoryError("");
    } catch (e) {
      setHistoryError(e instanceof Error ? e.message : "Unable to load scans.");
    } finally {
      setLoadingHistory(false);
      setHistoryReady(true);
    }
  }, [demo, onHistoryUpdate, requestedResourceId, routeScope]);
  useEffect(() => {
    void refreshHistory();
    try {
      setWorkspaceName(
        localStorage.getItem(`siteradar-workspace-${user?.id ?? "demo"}`) ||
          "Studio workspace",
      );
    } catch {
      /* Browser storage is optional. */
    }
  }, [refreshHistory]);
  useEffect(()=>{if(initialAudit)setAudit(previous=>keepLatestJob(previous,initialAudit));setHistory(previous=>mergeJobHistory(previous,initialAudits));},[initialAudit,initialAudits]);
  useEffect(()=>{if(view==='Fix prompt')setSelected(initialSelected);setSearch(initialFilters?.search??'');setCategory(initialFilters?.category??'All categories');setSeverity('All severities');},[view,initialSelected,initialFilters]);
  useEffect(() => {
    setMobileOpen(false);
    setProjectOpen(false);
    setExportOpen(false);
  }, [view, currentRoute.detailId]);
  useEffect(() => {
    if (audit.synthetic || !["queued", "running"].includes(audit.status))
      return;
    let disposed = false;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const r = await apiFetch(`/api/audits/${audit.id}`, { signal: controller.signal });
        if (!r.ok) throw new Error();
        const json = await r.json();
        if (!disposed) {
          setAudit(previous=>previous.id === json.data.id ? keepLatestJob(previous,json.data) : previous);
          onAuditUpdate?.(json.data);
          if (!["queued", "running"].includes(json.data.status)) {
            void refreshHistory();
            toast(
              json.data.status === "completed"
                ? "Your report is ready."
                : "Scan stopped. See the activity log for details.",
            );
            return;
          }
        }
      } catch {
        if (!disposed)
          toast.error("Progress connection interrupted. Retrying…", {
            id: "progress",
          });
      }
      if (!disposed) timer = setTimeout(poll, 2000);
    }
    timer = setTimeout(poll, 2000);
    return () => {
      disposed = true;
      controller.abort();
      clearInterval(timer);
    };
  }, [audit.id, audit.status, audit.synthetic, refreshHistory, onAuditUpdate]);
  function hrefFor(next:View,options?:NavigationOptions){
    let href=workspaceHref(next,{auditId:audit.id==='empty'?undefined:audit.id,projectId:audit.projectId,scope:currentRoute.scope});
    if(demo){const slug=next==='Overview'?'':next==='Projects'?'projects':next==='Integrations'?'settings/integrations':next==='Settings'?'settings':({Issues:'issues',Pages:'pages',Performance:'performance',Keywords:'keywords',Competitors:'competitors','Fix prompt':'fix-prompt','Audit history':'audits'} as Partial<Record<View,string>>)[next];href='/demo'+(slug?'/'+slug:'');}
    const query=new URLSearchParams();const ids=options?.selectedIds??selected;
    if(next==='Fix prompt'&&ids.length)query.set('issues',ids.join(','));
    if(next==='Fix prompt'&&options?.tool&&options.tool!=='brief')query.set('tool',options.tool);
    if(options?.category)query.set('category',options.category);
    if(options?.search)query.set('search',options.search);
    return href+(query.size?'?'+query.toString():'');
  }
  function navigate(next:View,options?:NavigationOptions){setMobileOpen(false);setProjectOpen(false);router.push(hrefFor(next,options));}
  function chooseAudit(a:Audit,scope:'audit'|'project'='audit'){setProjectOpen(false);setMobileOpen(false);setSelected([]);router.push(demo?'/demo':workspaceHref('Overview',{auditId:a.id,projectId:a.projectId,scope}));}
  function findingHref(finding: Finding) { return hrefFor('Issues') + '/' + encodeURIComponent(finding.id); }
  function created(a: Audit) {
    setAudit(a);
    onAuditUpdate?.(a);
    chooseAudit(a);
    void refreshHistory();
  }
  const filtered = useMemo(
    () =>
      audit.findings.filter(
        (f) =>
          (severity === "All severities" || f.severity === severity) &&
          (category === "All categories" || f.category === category) &&
          `${f.title} ${f.rule} ${f.pages.join(" ")}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [audit.findings, severity, category, search],
  );
  const openIssues = savedFindingCount(audit);
  const critical = audit.findings.filter(
    (f) => f.severity === "Critical",
  ).length;
  const host = new URL(audit.url).hostname;
  const [googlePromptEvidence, setGooglePromptEvidence] = useState<{ auditId: string; text: string }>();
  useEffect(() => {
    if (view === "Fix prompt" && !demo) setGooglePromptEvidence({ auditId: audit.id, text: readPromptGoogleEvidence(audit.id) });
  }, [view, audit.id, demo]);
  const googlePrompt = !demo && googlePromptEvidence?.auditId === audit.id ? googlePromptEvidence.text : "";
  const v2Prompt = v2Report;
  const promptItems = v2Prompt ? auditV2PromptItems(v2Prompt) : audit.findings;
  const includedV2Items = v2Prompt ? auditV2PromptItems(v2Prompt) : [];
  const prompt = [v2Prompt ? auditV2RepairPrompt(audit.url,v2Prompt,includedV2Items) : repairPrompt(audit, selected, showAiVisibility),
    v2Prompt && showAiVisibility ? answerSearchContext(audit) : "", googlePrompt].filter(Boolean).join("\n\n");
  const hasPromptEvidence = promptItems.length > 0 || Boolean(v2Prompt && auditV2MeasurementGaps(v2Prompt).length) || Boolean(googlePrompt || (showAiVisibility && answerSearchContext(audit)));
  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.success("Repair prompt copied.");
    } catch {
      toast.error("Clipboard access unavailable. Download the prompt instead.");
    }
  }
  function exportReport(format: string) {
    if (format === "PDF") {
      window.print();
    } else if (format === "JSON") {
      saveFile(
        `siteradar-${audit.id}.json`,
        JSON.stringify(audit, null, 2),
        "application/json",
      );
    } else {
      const cell = (x: string) =>
        `"${(/^[=+@\-\t\r]/.test(x) ? "'" : "") + x.replaceAll('"', '""')}"`;
      const rows = v2Report && showV2 ? [
        ["Rule","Version","Severity","Status","Category","Scope","Confidence","Impact","Finding","Affected URLs","Evidence","Recommendation"],
        ...v2Report.checks.map(check=>[check.ruleId,check.ruleVersion,check.severity,check.status,check.category,check.scope,
          String(check.confidence),check.impact,check.title,check.affectedUrls.join("; "),JSON.stringify(check.evidence),check.recommendation]),
      ] : [
        [
          "Rule",
          "Severity",
          "Category",
          "Finding",
          "Pages",
          "Evidence",
          "Recommendation",
        ],
        ...audit.findings.map((f) => [
          f.rule,
          f.severity,
          f.category,
          f.title,
          f.pages.join("; "),
          f.evidence,
          f.recommendation,
        ]),
      ];
      saveFile(
        `siteradar-${audit.id}.csv`,
        rows.map((row) => row.map(cell).join(",")).join("\r\n"),
        "text/csv;charset=utf-8",
      );
    }
    setExportOpen(false);
    toast.success(
      format === "PDF"
        ? "Print dialog opened. Choose Save as PDF."
        : `${format} report downloaded.`,
    );
  }
  async function cancel() {
    if (cancelling) return;
    setCancelling(true);
    try {
      const r = await apiFetch(`/api/audits/${audit.id}`, { method: "PATCH" });
      const json = await r.json();
      if (!r.ok) throw new Error();
      setAudit(previous=>previous.id === json.data.id ? keepLatestJob(previous,json.data) : previous);
      onAuditUpdate?.(json.data);
      void refreshHistory();
    } catch {
      toast.error(t("Could not cancel. Try again."));
    } finally {
      setCancelling(false);
    }
  }
  function toggleFinding(id: string) {
    setSelected((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : [...s, id],
    );
  }
  const active = ["queued", "running"].includes(audit.status);
  const job = savedAuditState(audit);
  const auditDate = (iso: string) => new Intl.DateTimeFormat(language, {
    dateStyle: "medium", timeStyle: "short", timeZone: "UTC",
  }).format(new Date(iso));
  const promptTool = audit.status === "completed" ? requestedPromptTool : "brief";
  const projects = [
    ...new Map(
      [...history].reverse().map((a) => [new URL(a.url).origin, a]),
    ).values(),
  ].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const matchingPages = useMemo(() => {
    if (view !== "Pages") return [];
    const query = search.trim().toLowerCase();
    return query ? audit.pages.filter(page => (page.url + page.title).toLowerCase().includes(query)) : audit.pages;
  }, [audit.pages, search, view]);
  const pagesPageSize = 50;
  const pageOfResults = Math.min(pagesPage, Math.max(1, Math.ceil(matchingPages.length / pagesPageSize)));
  const pageStart = (pageOfResults - 1) * pagesPageSize;
  const visiblePages = matchingPages.slice(pageStart, pageStart + pagesPageSize);
  const observedRanks =
    audit.rankings?.filter((r) => !r.error && r.position !== null) ?? [];
  const averageRank = observedRanks.length
    ? (
        observedRanks.reduce((sum, r) => sum + r.position!, 0) /
        observedRanks.length
      ).toFixed(1)
    : null;
  function newWebsite() {
    if (demo) {
      window.location.href = "/sign-up";
      return;
    }
    setScanConfig(undefined);
    setNewOpen(true);
  }
  function configure() {
    if (demo) {
      window.location.href = "/sign-up";
      return;
    }
    setScanConfig(audit.config);
    setNewOpen(true);
  }
  async function runAgain() {
    if (demo) {
      window.location.href = "/sign-up";
      return;
    }
    setRerunning(true);
    try {
      const r = await apiFetch("/api/audits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(audit.config),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      created(data.data);
      toast.success("Audit started with your saved settings.");
    } catch (e) {
      toast.error(t(e instanceof Error ? e.message : "Could not start audit."));
    } finally {
      setRerunning(false);
    }
  }
  async function signOut() {
    try {
      const r = await apiFetch("/api/auth/sign-out", { method: "POST" });
      if (!r.ok) throw new Error();
      window.location.href = "/sign-in";
    } catch {
      toast.error("Could not sign out. Try again.");
    }
  }
  const findingDetail=currentRoute.view==='Issues'&&currentRoute.detailId?audit.findings.find(f=>f.id===currentRoute.detailId):undefined;
  const pageDetail=currentRoute.view==='Pages'&&currentRoute.detailId?audit.pages.find(p=>p.id===currentRoute.detailId):undefined;
  if (!demo && routeScope !== "workspace" && audit.id === "empty") return (
    <main className="public-container public-page-title">
      {!historyReady ? <p role="status"><UiText text="Opening your workspace…" /></p> : <>
        <h1><UiText text={historyError ? "Connection interrupted." : "Report not found."} /></h1>
        {historyError && <p role="alert">{historyError}</p>}
        <Link href="/app/projects"><UiText text="Back to your workspace" /></Link>
      </>}
    </main>
  );
  if (audit.id === "empty"&&view!=="Settings"&&view!=="Integrations")
    return (
      <div className="public-site">
        <Toaster position="bottom-right" richColors closeButton />
        <header className="public-header">
          <Link className="public-brand" href="/" dir="ltr">
            <Scan size={28} />
            SiteRadar.
          </Link>
          <nav>
            <Link href="/pricing"><UiText text={"Free · Unlimited"} /></Link>
            <Link href="/docs"><UiText text={"Docs"} /></Link>
          </nav>
          <div className="public-header-actions">
            <button className="btn" onClick={signOut}>
              <UiText text={"Sign out"} />
            </button>
            <LanguageSwitch />
          </div>
        </header>
        <main className="public-container">
          <div className="workspace-empty">
            <GlobeHemisphereWest size={46} />
            <h1>Welcome, {user?.name.split(" ")[0] ?? "there"}.</h1>
            <p>
              <UiText text={"Add your website once. We’ll remember it, collect real measurements, and build a clear plan for what to improve."} />
            </p>
            <button className="btn primary" onClick={newWebsite}>
              <Plus size={19} />
              <UiText text={"Add your first website"} />
            </button>
            <p>
              <Link href="/demo"><UiText text={"Explore an example report"} /></Link> ·{" "}
              <Link href="/docs/getting-started">
                <UiText text={"Read the getting-started guide"} />
              </Link> · <Link href="/app/settings/integrations"><UiText text={"Set up integrations"} /></Link>
            </p>
          </div>
        </main>
        <NewAudit
          open={newOpen}
          onOpenChange={setNewOpen}
          onCreated={created}
        />
      </div>
    );
  return (
    <div className="app-shell">
      <Toaster position="bottom-right" richColors closeButton />
      <a href="#main" className="skip-link">
        <UiText text={"Skip to report"} />
      </a>
      {mobileOpen && (
        <button
          className="sidebar-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label={t("Close navigation")}
        />
      )}
      <aside className={`sidebar ${mobileOpen ? "is-open" : ""}`}>
        <a
          className="brand"
          href={demo ? "/" : "/app"}
          aria-label="SiteRadar home"
        >
          <span className="brand-symbol">
            <Scan size={27} weight="bold" />
            <i />
          </span>
          <span dir="ltr">
            SiteRadar<span className="brand-dot">.</span>
          </span>
        </a>
        <div className="sidebar-workspace-name">{t(workspaceName)}</div>
        <div className="workspace-picker">
          <span className="workspace-avatar">S</span>
          <div>
            <strong>{workspaceName}</strong>
            <span><UiText text={"Personal workspace"} /></span>
          </div>
          <CaretDown size={14} />
        </div>
        <div className="nav-caption"><UiText text={"WORKSPACE"} /></div>
        <button
          className={`nav-item ${view==='Projects'?'active':''}`}
          onClick={() => navigate("Projects")}
        >
          <FolderSimple size={19} />
          <UiText text={"All projects"} />
          <span className="nav-count">{demo ? 1 : projects.length}</span>
        </button>
        <div className="nav-caption project-caption">
          <UiText text={"CURRENT PROJECT"} />
          <span className="tiny-status" />
        </div>
        <button
          className="sidebar-project"
          aria-expanded={projectOpen}
          onClick={() => {
            setMobileOpen(false);
            setProjectOpen(!projectOpen);
          }}
        >
          <span className="project-letter">
            {audit.synthetic ? "f" : host[0].toUpperCase()}
          </span>
          <span className="sidebar-project-name" dir="auto" title={audit.name}>{audit.name}</span>
          <CaretDown size={13} />
        </button>
        <nav aria-label={t("Report navigation")}>
          {reportNav.map(({ name, icon: Icon }) => (
            <Link
              key={name}
              className={`nav-item ${view === name ? "active" : ""}`}
              href={hrefFor(name)} aria-current={view===name?'page':undefined}
              onClick={() => {
                setMobileOpen(false);
                setProjectOpen(false);
              }}
            >
              <Icon size={19} weight={view === name ? "fill" : "regular"} />
              <span>{t(name)}</span>
              {name === "Issues" && (
                <span className="nav-count issue-count">{openIssues}</span>
              )}
            </Link>
          ))}
          {!demo && audit.projectId && (
            <Link className={`nav-item ${view === "Project settings" ? "active" : ""}`}
              href={hrefFor("Project settings")} aria-current={view === "Project settings" ? "page" : undefined}
              onClick={() => { setMobileOpen(false); setProjectOpen(false); }}>
              <GearSix size={19} />
              <UiText text="Project settings" />
            </Link>
          )}
          <div className="nav-separator" />
          <button
            className={`nav-item ${view === "Audit history" ? "active" : ""}`}
            onClick={() => navigate("Audit history")}
          >
            <Clock size={19} />
            <UiText text={"Audit history"} />
          </button>
          <button
            className={`nav-item ${view === "Integrations" ? "active" : ""}`}
            onClick={() => navigate("Integrations")}
          >
            <SlidersHorizontal size={19} />
            <UiText text={"Integrations"} />
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-orbit">
              <Target size={21} />
            </span>
            <strong>A clearer path to growth.</strong>
            <p>
              Less guesswork.
              <br />
              More things worth fixing.
            </p>
            <button onClick={newWebsite}>
              <UiText text={"Run a new audit"} />
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="sidebar-utility">
            <Link href="/docs">
              <Question size={16} />
              <UiText text={"Docs"} />
            </Link>
            <Link href="/pricing">
              <UiText text="Pricing" />
              <ArrowUpRight size={14} />
            </Link>
          </div>
          <button
            className={`nav-item ${view === "Settings" ? "active" : ""}`}
            onClick={() => navigate("Settings")}
          >
            <GearSix size={19} />
            <UiText text={"Settings"} />
          </button>
          {user && <div className="profile">
            <span className="avatar">SR</span>
            <div>
              <strong><bdi>{user.name}</bdi></strong>
              <span>
                {demo ? <UiText text="Example workspace" /> : <UiText text="Free plan · Unlimited" />}
              </span>
            </div>
            {user && (
              <button
                className="icon-btn"
                onClick={signOut}
                aria-label={t("Sign out")}
              >
                <SignOut size={19} />
              </button>
            )}
          </div>}
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="icon-btn mobile-menu"
              aria-label={t("Open navigation")}
              aria-expanded={mobileOpen}
              onClick={() => {
                setProjectOpen(false);
                setMobileOpen(true);
              }}
            >
              <List size={22} />
            </button>
            <span className="breadcrumb-root"><UiText text={"Workspace"} /></span>
            {showProjectIdentity && <>
              <CaretRight size={12} />
              <button onClick={() => setProjectOpen(!projectOpen)}>{audit.name}</button>
            </>}
            <CaretRight size={12} />
            <strong>{t(view)}</strong>
          </div>
          <div className="topbar-right">
            <LanguageSwitch />
            <span className="local-indicator">
              <i />
              <UiText text={"Local workspace"} />
            </span>
            <button
              className={`icon-btn ${notifications ? "pressed" : ""}`}
              aria-label={t("Notifications")}
              onClick={() => setNotifications(!notifications)}
            >
              <Bell size={20} />
              <span className="notification-dot" />
            </button>
            <span className="avatar small">SR</span>
          </div>
          {notifications && (
            <div className="notification-popover">
              <h3><UiText text={"Workspace activity"} /></h3>
              <p>
                {audit.synthetic
                  ? "You’re viewing the example report. Run an audit to collect your own evidence."
                  : audit.events.at(-1)?.message}
              </p>
              {history.filter(report => report.monitoringChanges?.length).slice(0, 3).map(report => (
                <Link key={report.id} className="text-link"
                  href={workspaceHref("Overview", { auditId: report.id, scope: "audit" })}
                  onClick={() => setNotifications(false)}>
                  <bdi>{report.name}</bdi> · {report.monitoringChanges!.length} <UiText text="Monitoring changes" />
                </Link>
              ))}
              <button
                className="text-link"
                onClick={() => {
                  navigate("Audit history");
                  setNotifications(false);
                }}
              >
                <UiText text={"View audit history"} />
                <ArrowRight size={14} />
              </button>
            </div>
          )}
        </header>
        {projectOpen && (
          <div className="project-popover">
            <div className="popover-heading">
              <UiText text={"Switch project"} />
              <button
                className="icon-btn"
                onClick={() => setProjectOpen(false)}
                aria-label={t("Close projects")}
              >
                <X size={16} />
              </button>
            </div>
            {demo && (
              <button onClick={() => chooseAudit(exampleAudit)}>
                <span className="project-letter">f</span>
                <span>
                  <bdi>Form & Field</bdi><small><UiText text={"Example project"} /></small>
                </span>
                {audit.synthetic && <Check size={16} />}
              </button>
            )}
            {projects.map((a) => (
              <Link className="project-choice" key={a.id} href={demo?'/demo':workspaceHref('Overview',{projectId:a.projectId,auditId:a.id,scope:'project'})}>
                <GlobeHemisphereWest size={20} />
                <span>
                  <bdi>{a.name}</bdi>
                  <small>
                    {t(a.status)} ·{" "}
                    {new Date(a.createdAt).toLocaleDateString("en-GB", {
                      timeZone: "Asia/Jerusalem",
                    })}
                  </small>
                </span>
              </Link>
            ))}
            <button
              className="add-project"
              onClick={() => {
                setProjectOpen(false);
                newWebsite();
              }}
            >
              <Plus size={18} />
              <UiText text={"Audit a new website"} />
            </button>
          </div>
        )}
        <main id="main" className="main-content">
          {demo && (
            <div className="demo-banner">
              You’re exploring an illustrative report.{" "}
              <Link href="/sign-up"><UiText text={"Create your free workspace"} /></Link>
            </div>
          )}
          <div className="page-heading">
            <div>
              <h1>{t(titles[view])}</h1>
              <p>
                {t(view === "Overview"
                  ? "A complete picture of your search health. A clear idea of what’s next."
                  : view === "Issues"
                    ? "Prioritized findings, backed by page-level evidence."
                    : view === "Fix prompt"
                      ? "A practical repair brief, built from the issues you choose."
                      : view === "Project settings"
                        ? "Manage scheduled scans and shared reports for this project."
                      : view === "Integrations"
                        ? "Keep external measurements connected to their source."
                        : "Search intelligence you can trace back to the evidence.")}
              </p>
            </div>
            {showAuditControls && <div className="heading-actions">
              <div className="export-wrap">
                <button
                  className="btn"
                  onClick={() => setExportOpen(!exportOpen)} disabled={audit.id==='empty'}
                >
                  <DownloadSimple size={16} />
                  <UiText text={"Export report"} />
                  <CaretDown size={12} />
                </button>
                {exportOpen && (
                  <div className="export-menu">
                    {["PDF", "CSV", "JSON"].map((f) => (
                      <button key={f} onClick={() => exportReport(f)}>
                        <UiText text={"Export"} /> {f}
                        {f === "PDF" && <small><UiText text={"Print to PDF"} /></small>}
                      </button>
                    ))}
                    {!demo && user && (
                      <button onClick={() => { setExportOpen(false); navigate("Fix prompt", { tool: "branded" }); }}>
                        <UiText text="Branded report" />
                      </button>
                    )}
                  </div>
                )}
              </div>
              {!demo && audit.id!=='empty' && (
                <>
                  <button className="btn" onClick={configure}>
                    <GearSix size={17} />
                    <UiText text={"Scan settings"} />
                  </button>
                  <button
                    className="btn primary"
                    onClick={runAgain}
                    disabled={active || rerunning}
                  >
                    <ArrowsClockwise
                      size={17}
                      className={rerunning ? "spin" : ""}
                    />
                    <UiText text={"Run again"} />
                  </button>
                </>
              )}
              <button className="btn" onClick={newWebsite}>
                <Plus size={17} />
                <UiText text={"New website"} />
              </button>
            </div>}
            {view === "Projects" && <button className="btn primary" onClick={newWebsite}>
              <Plus size={17} /><UiText text="New website" />
            </button>}
          </div>
          {showProjectIdentity && (showAuditControls || view === "Project settings") && audit.id!=='empty' && <div className="project-strip">
            <div className="site-identity">
              <span className="site-mark">
                {audit.synthetic ? "f" : host[0].toUpperCase()}
                <span />
              </span>
              <div>
                <strong>
                  {host}
                  <ArrowSquareOut size={12} />
                </strong>
                <span>
                  {audit.synthetic
                    ? "Design-led objects for everyday work"
                    : audit.url}
                </span>
              </div>
            </div>
            {showAuditControls && <div className="scan-context">
              <span>
                <GlobeHemisphereWest size={14} />
                {t(audit.config.country)}
              </span>
              <span>
                <Monitor size={14} />
                {t(audit.config.device)}
              </span>
              <span>
                <Clock size={14} />
                {audit.synthetic
                  ? "Nov 3, 2026 · 09:44"
                  : new Date(audit.createdAt).toLocaleString("en-GB", {
                      timeZone: "Asia/Jerusalem",
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
              </span>
              <span className={`status-pill ${active ? "pending" : ""}`}>
                <i />
                {t(active
                  ? "Scan in progress"
                  : audit.status === "completed"
                    ? "Audit complete"
                    : audit.status)}
              </span>
            </div>}
          </div>}
          {showAuditControls && audit.id!=='empty'&&(audit.synthetic ? (
            <div className="example-label">
              <Info size={14} />
              <span>
                <UiText text={"Example workspace"} />{" "}
                <span className="example-detail">
                  · Explore a sample report. All measurements are illustrative.
                </span>
              </span>
              <button onClick={newWebsite}>
                <UiText text={"Audit your website"} />
                <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            <div className="example-label live-label">
              <ShieldCheck size={15} />
              <span>
                <UiText text={job.banner} />
              </span>
              <button onClick={() => navigate("Integrations")}>
                <UiText text={"View capabilities"} />
                <ArrowRight size={13} />
              </button>
            </div>
          ))}
          {showAuditControls && (active ||
            audit.status === "failed" ||
            audit.status === "cancelled") && (
            <section className="progress-panel">
              <div className="section-heading">
                <h2>
                  {active ? (
                    <>
                      <SpinnerGap className="spin" size={18} />{" "}
                      {t(audit.status === "queued"
                        ? "Your scan is queued"
                        : "Collecting page evidence")}
                    </>
                  ) : audit.status === "failed" ? (
                    t("The scan needs your attention")
                  ) : (
                    t("Scan cancelled")
                  )}
                </h2>
                {active ? (
                  <button className="btn" onClick={cancel} disabled={cancelling}>
                    <UiText text={cancelling ? "Cancelling…" : "Cancel scan"} />
                  </button>
                ) : (
                  <button
                    className="btn"
                    onClick={runAgain}
                    disabled={rerunning}
                  >
                    <UiText text={"Retry saved settings"} />
                  </button>
                )}
              </div>
              <p role="status">{audit.error ?? audit.events.at(-1)?.message ?? t(job.banner)}</p>
              <dl className="audit-job-facts">
                {job.startedAt && <div><dt><UiText text="Started at" /></dt><dd><time dateTime={job.startedAt}>{auditDate(job.startedAt)} <bdi>UTC</bdi></time></dd></div>}
                {job.finishedAt && <div><dt><UiText text="Finished at" /></dt><dd><time dateTime={job.finishedAt}>{auditDate(job.finishedAt)} <bdi>UTC</bdi></time></dd></div>}
                <div><dt><UiText text="Pages saved so far" /></dt><dd><bdi>{new Intl.NumberFormat(language).format(job.pagesSaved)}</bdi></dd></div>
              </dl>
              <div className="event-log">
                {audit.events.slice(-5).map((e, i) => (
                  <div key={i}>
                    <time dateTime={e.time}>{Number.isFinite(Date.parse(e.time)) ? <>{auditDate(e.time)} <bdi>UTC</bdi></> : "—"}</time>
                    <span>{e.message}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {view === "Projects" && (
            <section className="panel report-panel">
              <div className="section-heading">
                <h2><UiText text={"Saved websites"} /></h2>
                <button className="btn primary" onClick={newWebsite}>
                  <Plus size={18} />
                  <UiText text={"Add website"} />
                </button>
              </div>
              <div className="project-summary-list">
                {(demo ? [exampleAudit] : projects).map((a) => (
                  <Link className="project-choice" key={a.id} href={demo?'/demo':workspaceHref('Overview',{projectId:a.projectId,auditId:a.id,scope:'project'})}>
                    <GlobeHemisphereWest size={26} />
                    <div>
                      <strong>{a.name}</strong>
                      <span>
                        {a.pages.length} pages · {savedFindingCount(a)} findings ·{" "}
                        {t(a.status)}
                      </span>
                      <span>
                        <UiText text={"Last audit:"} />{" "}
                        {new Date(a.createdAt).toLocaleDateString("en-GB", {
                          timeZone: "Asia/Jerusalem",
                        })}
                      </span>
                    </div>
                    <ArrowRight size={20} />
                  </Link>
                ))}
              </div>
            </section>
          )}
          {view === "Performance" && (
            <>
              <PerformancePanel audit={audit} />
              {!audit.performance && !audit.performanceCoverage?.measurements.some(entry => entry.report) && (
                <section className="panel report-panel">
                  <Empty
                    icon={Monitor}
                    heading="h2"
                    text={
                      active
                        ? "Measuring selected pages…"
                        : "Measure your site’s actual performance."
                    }
                    detail="Run this project with its saved device and Lighthouse coverage settings."
                  />
                  <button
                    className="btn primary"
                    onClick={runAgain}
                    disabled={active || rerunning}
                  >
                    <ArrowsClockwise size={18} />
                    <UiText text={"Run performance audit"} />
                  </button>
                </section>
              )}
            </>
          )}
          {view === "Project settings" && !demo && audit.projectId && (
            <div className="project-settings-stack" key={audit.projectId}>
              <ProjectMonitoring projectId={audit.projectId} />
              <ClientReportAccess projectId={audit.projectId} />
            </div>
          )}
          {v2Report && showV2 && !findingDetail && (view === "Overview" || view === "Issues") &&
            <AuditV2ReportPanel
              key={audit.id}
              report={v2Report}
              auditId={audit.id}
              pageComparison={pageComparison}
              verification={view==="Overview"?{audit,history}:undefined}
              partial={audit.status === "failed" || audit.status === "cancelled"}
              visibilityUrl={!demo && !audit.synthetic && audit.status === "completed" ? audit.url : undefined}
              issuesHref={hrefFor("Issues")}
              promptHref={hrefFor("Fix prompt", {selectedIds: []})}
              previous={view === "Overview" ? previousAuditV2(audit, history) : undefined}
              view={view === "Overview" ? "overview" : "issues"}
              rescan={(view === "Issues" || view === "Overview") && user && !demo && !audit.synthetic && audit.status === "completed" && URL.canParse(audit.config.url)
                ? { origin: new URL(audit.config.url).origin, openSettings: urls => {
                  setScanConfig({ ...audit.config, includeUrls: urls, authorized: false });
                  setNewOpen(true);
                } }
                : undefined}
            />}
          {view === "Overview" && !showV2 && audit.crawlCoverage && (
            <ReportDisclosure title={<UiText text="Crawl coverage" />}>
              {audit.crawlCoverage.discovered !== undefined && <p>
                <strong>{audit.crawlCoverage.checked ?? 0} / {audit.crawlCoverage.discovered}</strong>{" "}
                <UiText text="discovered URLs checked" /> ({audit.crawlCoverage.discovered
                  ? Math.round((audit.crawlCoverage.checked ?? 0) / audit.crawlCoverage.discovered * 100) : 0}%)
              </p>}
              {audit.crawlCoverage.inventoryLimited && <p className="muted">
                <UiText text="This report uses a bounded inventory of discovered URLs." />
              </p>}
              {audit.crawlCoverage.skipped?.map(bucket => (
                <ReportDisclosure key={bucket.reason} title={<><UiText text={{
                    robots: "Blocked by robots.txt", non_html: "Non-HTML responses",
                    request_failed: "Request or analysis failed", depth: "Outside the observed click depth",
                    page_limit: "Stopped by page limit", time_limit: "Stopped by time limit",
                  }[bucket.reason]} /> · {bucket.count}</>}>
                  <ul>{bucket.examples.map(url => <li className="wrap-anywhere" key={url}><bdi>{url}</bdi></li>)}</ul>
                  {bucket.count > bucket.examples.length && <p className="muted"><UiText text="Showing the first 30 URLs for this reason." /></p>}
                </ReportDisclosure>
              ))}
              <p><UiText text="URLs attempted" /> {audit.crawlCoverage.attempted} · <UiText text="Pages rendered" /> {audit.crawlCoverage.rendered} · <UiText text="Render attempts that fell back to HTML" /> {audit.crawlCoverage.renderFailures}</p>
              <p><UiText text={{ exhausted: "Discovered queue exhausted", page_limit: "Configured crawl page limit reached", time_limit: "Worker crawl time limit reached" }[audit.crawlCoverage.end]} /></p>
            </ReportDisclosure>
          )}
          {view === "Overview" && !demo && !showV2 && <FindingComparison audit={audit} history={history} />}
          {view === "Overview" && !demo && <MonitoringChanges audit={audit} />}
          {view === "Overview" && !demo && audit.id !== "empty" && <SearchConsoleOverview audit={audit} />}
          {view === "Overview" && !showV2 && (
            <>
              <section className="overview-summary">
                <div className="health-summary">
                  <div className="section-heading">
                    <h2>
                      <UiText text={"Site health"} />
                      <Info size={14} />
                    </h2>
                    <span className="quiet-label"><UiText text={"OVERALL SCORE"} /></span>
                  </div>
                  <div className="health-main">
                    <ScoreRing score={audit.score} />
                    <div className="health-description">
                      <span className="badge healthy">
                        <span />
                        {audit.synthetic
                          ? "Good foundation"
                          : audit.score !== null
                            ? <UiText text={"Measured audit"} />
                            : <UiText text={"Collecting evidence"} />}
                      </span>
                      <h3>
                        {audit.synthetic ? (
                          <>
                            Good. Let’s make
                            <br />
                            it great.
                          </>
                        ) : (
                          <>
                            {audit.score !== null
                              ? audit.score >= 80
                                ? <UiText text={"A strong foundation."} />
                                : <UiText text={"A focused path forward."} />
                              : <UiText text={"Your audit is taking shape."} />}
                          </>
                        )}
                      </h3>
                      <p>
                        {audit.synthetic
                          ? "Your site is doing a lot right. A few focused fixes can take it further."
                          : audit.score !== null
                            ? <UiText text={"Based on the available checks in this report. Open any finding to see its evidence."} />
                            : <UiText text={"Your actual scores will appear as checks finish."} />}
                      </p>
                      {audit.synthetic && (
                        <span className="positive">
                          <TrendUp size={15} />
                          12 points<span>vs. previous example</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="health-footer">
                    <span>
                      <i className="legend-dot green" />
                      <UiText text={"0–49 Needs attention"} />
                    </span>
                    <span>
                      <i className="legend-dot lime" />
                      <UiText text={"50–79 Good"} />
                    </span>
                    <span>
                      <i className="legend-dot deep" />
                      <UiText text={"80–100 Great"} />
                    </span>
                  </div>
                </div>
                <div className="trend-summary">
                  <div className="section-heading">
                    <div>
                      <h2>
                        {audit.synthetic
                          ? "Moving in the right direction"
                          : <UiText text={"Your audit history"} />}
                      </h2>
                      <p>
                        {audit.synthetic
                          ? "Small improvements. Compounding results."
                          : <UiText text={"Real measurements from this website and device."} />}
                      </p>
                    </div>
                    <select
                      className="compact-select"
                      aria-label="Health trend period"
                      value={period}
                      onChange={(e) => setPeriod(e.target.value)}
                    >
                      <option value={"30 days"}><UiText text={"30 days"} /></option>
                      <option value={"14 days"}><UiText text={"14 days"} /></option>
                      <option value={"7 days"}><UiText text={"7 days"} /></option>
                    </select>
                  </div>
                  <HealthChart
                    period={period}
                    audit={audit}
                    history={history}
                  />
                  <div className="chart-legend">
                    <span>
                      <i className="legend-line" />
                      <UiText text={"Audit score"} />
                    </span>
                    <span>
                      <i className="legend-line pale" />
                      <UiText text={"SEO score"} />
                    </span>
                    <span className="synthetic-note">
                      {audit.synthetic ? "Example trend" : <UiText text={"Observed snapshots"} />}
                    </span>
                  </div>
                </div>
              </section>
              <section className="metric-strip" aria-label="Audit summary">
                <Metric
                  label="Pages crawled"
                  value={String(audit.pages.length)}
                  detail={
                    audit.synthetic
                      ? "12 example pages shown"
                      : audit.config.maxPages
                        ? `of ${audit.config.maxPages} selected pages`
                        : "All-pages crawl"
                  }
                  icon={FileText}
                />
                <Metric
                  label="Open issues"
                  value={String(openIssues)}
                  detail={`${critical} critical · ${audit.findings.filter((f) => f.severity === "High").length} high priority`}
                  icon={Flag}
                  warning
                />
                <Metric
                  label="Tracked keywords"
                  value={String(audit.config.keywords.length)}
                  detail={
                    audit.synthetic
                      ? "2 in the top 10"
                      : audit.rankingStatus === "ready"
                        ? "Observed search results"
                        : "Saved for search tracking"
                  }
                  icon={MagnifyingGlass}
                />
                <Metric
                  label="Average position"
                  value={
                    audit.synthetic ? "16.6" : (averageRank ?? "—")
                  }
                  detail={
                    audit.synthetic
                      ? "↑ 4.2 positions · example"
                      : audit.rankingStatus === "ready"
                        ? (averageRank === null ? "No matches in checked results" : "Matched keywords only")
                        : "Check saved keywords on Google"
                  }
                  icon={TrendUp}
                />
              </section>
              {!audit.synthetic && audit.status === "completed" && <AuditInterpretation audit={audit} />}
              <section className="category-section">
                <div className="section-heading">
                  <h2>
                    <UiText text={"The bigger picture"} />
                    <span className="heading-note">
                      <UiText text={"Five perspectives. One healthier website."} />
                    </span>
                  </h2>
                  <button
                    className="text-link"
                    onClick={() => navigate("Issues")}
                  >
                    <UiText text={"Explore all findings"} />
                    <ArrowRight size={14} />
                  </button>
                </div>
                <div className="category-grid">
                  {(audit.scores.length
                    ? audit.scores
                    : exampleAudit.scores.map((s) => ({
                        ...s,
                        value: null,
                        note: "Waiting for scan",
                      }))
                  ).map((s, i) => (
                    <button
                      className="category-item"
                      key={s.category}
                      onClick={() => {
                        if(s.category==='Performance')navigate('Performance');else navigate("Issues",{category:s.category});
                      }}
                    >
                      <div className="category-label">
                        <span>
                          {s.category === "GEO readiness" ? "GEO" : t(s.category)}
                        </span>
                        {i === 1 ? (
                          <span className="small-chip"><UiText text={"AI readiness"} /></span>
                        ) : (
                          <ArrowUpRight size={15} />
                        )}
                      </div>
                      <div className="category-score">
                        <strong
                          className={
                            s.value !== null && s.value < 70 ? "amber-text" : ""
                          }
                        >
                          {s.value ?? "—"}
                        </strong>
                        <span>/ 100</span>
                        <MiniBars value={s.value} />
                      </div>
                      <div className="category-track">
                        <span
                          style={{ width: `${s.value ?? 0}%` }}
                          className={
                            s.value !== null && s.value < 70 ? "amber" : ""
                          }
                        />
                      </div>
                      <p>
                        <i
                          className={
                            s.value !== null && s.value < 70 ? "amber-dot" : ""
                          }
                        />
                        {s.note}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
              <div className="bottom-grid">
                <section className="priorities panel">
                  <div className="section-heading">
                    <div>
                      <h2>
                        <UiText text={"Start here"} />
                        <span className="count-chip">
                          {audit.findings.length}
                        </span>
                      </h2>
                      <p><UiText text={"The fixes most likely to move the needle."} /></p>
                    </div>
                    <button
                      className="text-link"
                      onClick={() => navigate("Issues")}
                    >
                      <UiText text={"View all issues"} />
                      <ArrowRight size={14} />
                    </button>
                  </div>
                  <div className="priority-list">
                    {audit.findings.slice(0, 4).map((f, i) => (
                      <Link
                        className="priority-row"
                        key={f.id}
                        href={findingHref(f)}
                      >
                        <span
                          className={`priority-indicator ${f.severity.toLowerCase()}`}
                        >
                          {i === 0 && f.severity === "Critical" ? (
                            <Warning size={18} />
                          ) : (
                            <Flag size={17} />
                          )}
                        </span>
                        <div>
                          <strong>{f.title}</strong>
                          <span>
                            {f.pages.length} pages affected
                            <span className="dot-separator">·</span>
                            {f.category}
                            <span className="dot-separator">·</span>
                            {f.effort}
                          </span>
                        </div>
                        <Badge severity={f.severity} />
                        <CaretRight size={14} />
                      </Link>
                    ))}
                    {!audit.findings.length && (
                      <div className="empty-state">
                        <CheckCircle size={28} />
                        <p>
                          {active
                            ? <UiText text={"Findings will appear as pages are analyzed."} />
                            : <UiText text={"No findings in this report."} />}
                        </p>
                      </div>
                    )}
                  </div>
                </section>
                <section className="next-step">
                  <div className="next-step-icon">
                    <Code size={24} />
                    <span className="small-cross">+</span>
                  </div>
                  <span className="small-chip"><UiText text={"FROM INSIGHT TO ACTION"} /></span>
                  <h2>
                    <UiText text={"A report is a start."} />
                    <br /><UiText text={"A fix is progress."} />
                  </h2>
                  <p>
                    <UiText text={"Turn your audit findings into a focused repair prompt for your developer or coding agent."} />
                  </p>
                  <button
                    className="btn primary"
                    onClick={() => navigate("Fix prompt")}
                  >
                    <UiText text={"Build your fix prompt"} />
                    <ArrowRight size={16} />
                  </button>
                  <div className="next-step-foot">
                    <CheckCircle size={13} />
                    <UiText text={"Specific to your site. Grounded in evidence."} />
                  </div>
                </section>
              </div>
            </>
          )}
          {findingDetail&&<FindingDetails audit={audit} finding={findingDetail} backHref={hrefFor('Issues')} pagesHref={hrefFor('Pages')} onAdd={()=>navigate('Fix prompt',{selectedIds:[...new Set([...selected,findingDetail.id])]})}/>}
          {pageDetail&&<PageDetails audit={audit} page={pageDetail} backHref={hrefFor('Pages')} issuesHref={hrefFor('Issues')}/>}
          {view === "Issues" && !findingDetail && !showV2 && (
            <>
            <section className="panel answer-readiness-nav" aria-label={t("Answer readiness")}>
              <span><strong><UiText text="Answer readiness" /></strong><small><UiText text="These checks do not measure live answer visibility." /></small></span>
              <div className="answer-readiness-actions">
                {(["AEO", "AIO"] as const).map(kind => (
                  <button key={kind} type="button" className={`btn${category === kind ? " primary" : ""}`}
                    aria-pressed={category === kind} aria-label={`${kind}: ${t(kind === "AEO" ? "Answer text" : "Source attribution")}`}
                    onClick={() => { setCategory(category === kind ? "All categories" : kind); setSeverity("All severities"); setSearch(""); }}>
                    <strong>{kind}</strong><span><UiText text={kind === "AEO" ? "Answer text" : "Source attribution"} /></span>
                  </button>
                ))}
              </div>
            </section>
            {(category === 'All categories' || category === 'GEO readiness' || category === 'SEO') && <SemanticReviewPanel audit={audit}/>}
            <section className="panel report-panel">
              <div className="section-heading">
                <h2>
                  <UiText text={"All findings"} />
                  <span className="count-chip">{filtered.length}</span>
                </h2>
                <button
                  className="btn"
                  disabled={!filtered.length}
                  onClick={() => {
                    navigate("Fix prompt",{selectedIds:filtered.map(f=>f.id)});
                  }}
                >
                  <Code size={16} />
                  <UiText text={"Build prompt from results"} />
                </button>
              </div>
              <div className="filters">
                <Search
                  value={search}
                  onChange={setSearch}
                  placeholder="Search findings or page URLs…"
                />
                <select
                  aria-label={t("Filter severity")}
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value)}
                >
                  {["All severities", "Critical", "High", "Medium", "Low"].map(
                    (s) => (
                      <option key={s} value={s}>{t(s)}</option>
                    ),
                  )}
                </select>
                <select
                  aria-label={t("Filter category")}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {[
                    "All categories",
                    "SEO",
                    "GEO readiness",
                    "AEO",
                    "AIO",
                    "Performance",
                    "Accessibility",
                    "Technical",
                  ].map((s) => (
                    <option key={s} value={s}>{t(s)}</option>
                  ))}
                </select>
              </div>
              {(category === "AEO" || category === "AIO") && (
                <>
                  <p className="field-help"><UiText text={category === "AEO" ? "AEO reviews nearby answer text under questions, including expandable FAQs." : "AIO reviews quotation attribution in the page content."} />{" "}<UiText text="These checks do not measure live answer visibility." /></p>
                  {(showAiVisibility || category === "AEO") && <SearchAnswerObservations audit={audit} category={category} />}
                </>
              )}
              {category !== "All categories" && !audit.findings.some(f => f.category === category) &&
                ((category !== "AEO" && category !== "AIO") || audit.positives?.some(signal => signal.category === category)) && (
                <section className="category-positive-panel" aria-label={`${category} positive signals`}>
                  <div className="section-heading">
                    <div>
                      <span className="public-eyebrow"><UiText text={"VERIFIED POSITIVES"} /></span>
                      <h3>{category === "GEO readiness" ? "GEO" : category} <UiText text={"positive signals"} /></h3>
                      <p><UiText text={"Evidence that this category is working on the pages we checked."} /></p>
                    </div>
                    <CheckCircle size={25} />
                  </div>
                  <PositiveSignals audit={audit} category={category as Category} />
                </section>
              )}
              {['SEO', 'GEO readiness', 'Technical'].includes(category) && (
                <DiscoveryFiles audit={audit} paths={category === 'GEO readiness' ? ['/llms.txt', '/llms-full.txt', '/robots.txt'] : ['/robots.txt', '/sitemap.xml']} />
              )}
              <div className="findings-table">
                {filtered.map((f) => (
                  <div className="finding-row" key={f.id}>
                    <input
                      type="checkbox"
                      checked={selected.includes(f.id)}
                      onChange={() => toggleFinding(f.id)}
                      aria-label={`Add ${f.title} to repair prompt`}
                    />
                    <Link
                      className="finding-title"
                      href={findingHref(f)}
                    >
                      <span className="rule-id">{f.rule}</span>
                      <strong>{f.title}</strong>
                      <span>
                        {f.pages.length} pages · {f.category} · {f.kind}
                      </span>
                    </Link>
                    <Badge severity={f.severity} />
                    <Link
                      className="icon-btn"
                      aria-label={`View ${f.title}`}
                      href={findingHref(f)}
                    >
                      <ArrowUpRight size={18} />
                    </Link>
                  </div>
                ))}
              </div>
              {!filtered.length && (
                <Empty text={(category === "AEO" || category === "AIO") &&
                  !audit.findings.some(f => f.category === category) &&
                  !audit.positives?.some(signal => signal.category === category)
                  ? "No evidence was recorded for this category. This is not a passing result."
                  : "No findings match these filters."} />
              )}
            </section>
            </>
          )}
          {view === "Pages" && pageDetail && !demo && (
            <button className="btn" disabled={active} onClick={() => {
              setScanConfig({ ...audit.config, includeUrls: [pageDetail.url] });
              setNewOpen(true);
            }}><UiText text="Scan this URL" /></button>
          )}
          {view === "Pages" && !pageDetail && (
            <section className="panel report-panel">
              <div className="section-heading">
                <h2>
                  <UiText text={"Crawled pages"} />
                  <span className="count-chip">{audit.pages.length}</span>
                </h2>
                <span className="muted">
                  {audit.synthetic
                    ? "12 example pages shown"
                    : "Rendered HTML when available · see measurement notes"}
                </span>
              </div>
              <div className="filters">
                <Search
                  value={search}
                  onChange={value => { setSearch(value); setPagesPage(1); }}
                  placeholder="Search page URL or title…"
                />
              </div>
              {audit.crawlCoverage?.linkGraphLimited && <p className="muted">
                <UiText text="The observed link graph reached its size limit. Depth and inbound counts describe the retained links." />
              </p>}
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th><UiText text={"Page"} /></th>
                      <th>HTTP</th>
                      <th><UiText text={"Index directive"} /></th>
                      <th><UiText text={"Words"} /></th>
                      <th><UiText text="Internal links" /></th>
                      <th><UiText text="External links" /></th>
                      <th><UiText text="Inbound pages" /></th>
                      <th><UiText text="Click depth" /></th>
                      <th><UiText text={"Findings"} /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visiblePages.map((p) => (
                        <tr key={p.url}>
                          <td>
                            <Link className="page-detail-link" href={hrefFor('Pages')+'/'+encodeURIComponent(p.id??'unknown')}><strong>{p.title || "Untitled page"}</strong></Link>
                            <span className="table-sub">
                              {new URL(p.url).pathname}
                            </span>
                          </td>
                          <td>
                            <span
                              className={
                                p.status === 200 ? "positive" : "amber-text"
                              }
                            >
                              {p.status}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`status-text ${p.indexable ? "" : "amber-text"}`}
                            >
                              <i />
                              <UiText text={p.indexable ? "No noindex observed" : "Excluded / error"} />
                            </span>
                          </td>
                          <td>{p.words.toLocaleString("en-GB")}</td>
                          <td>{p.linkCounts?.internal ?? "—"}</td>
                          <td>{p.linkCounts?.external ?? "—"}</td>
                          <td>{p.linkCounts?.inbound ?? "—"}</td>
                          <td>{p.crawlDepth ?? "—"}</td>
                          <td>
                            <button
                              className="issue-link"
                              onClick={() => {
                                navigate("Issues",{search:p.url});
                              }}
                            >
                              {p.issues} findings
                              <ArrowUpRight size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              {matchingPages.length > pagesPageSize && <nav className="prompt-actions mt-3" aria-label={t("Pagination")}>
                <button type="button" className="btn" disabled={pageOfResults <= 1}
                  onClick={() => setPagesPage(pageOfResults - 1)}><UiText text="Previous" /></button>
                <span role="status">{pageStart + 1}–{pageStart + visiblePages.length} / {matchingPages.length}</span>
                <button type="button" className="btn" disabled={pageStart + visiblePages.length >= matchingPages.length}
                  onClick={() => setPagesPage(pageOfResults + 1)}><UiText text="Next" /></button>
              </nav>}
              {!!audit.pages.length && !matchingPages.length && <Empty text="No pages match this search." />}
              {!audit.pages.length && (
                <Empty text="Pages will appear after the worker fetches your website." />
              )}
            </section>
          )}
          {view === "Keywords" && (
            <section className="panel report-panel">
              <div className="section-heading">
                <div>
                  <h2><UiText text={"Keyword rankings"} /></h2>
                  <p>
                    Google · {audit.config.country} · {audit.config.language} ·{" "}
                    {audit.config.device}
                  </p>
                </div>
                <span className="small-chip">
                  {audit.synthetic
                    ? "SYNTHETIC EXAMPLE"
                    : audit.rankingStatus === "ready"
                      ? "SERPAPI · OBSERVED"
                      : "SAVED KEYWORDS"}
                </span>
              </div>
              {audit.synthetic ? (
                <>
                  <div className="filters">
                    <Search
                      value={search}
                      onChange={setSearch}
                      placeholder="Search keywords…"
                    />
                    <span className="muted">
                      Example check · Nov 3, 2026, 09:44 Jerusalem
                    </span>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th><UiText text={"Keyword"} /></th>
                          <th><UiText text={"Position"} /></th>
                          <th><UiText text={"Change"} /></th>
                          <th><UiText text={"Monthly volume"} /></th>
                          <th><UiText text={"Ranking page"} /></th>
                        </tr>
                      </thead>
                      <tbody>
                        {exampleKeywords
                          .filter((k) =>
                            k.phrase.includes(search.toLowerCase()),
                          )
                          .map((k) => (
                            <tr key={k.phrase}>
                              <td>
                                <strong>{k.phrase}</strong>
                              </td>
                              <td>
                                <span className="rank-position">
                                  {k.position}
                                </span>
                              </td>
                              <td>
                                <span
                                  className={
                                    k.change > 0 ? "positive" : "negative"
                                  }
                                >
                                  {k.change > 0 ? (
                                    <ArrowUpRight size={14} />
                                  ) : (
                                    <ArrowDownRight size={14} />
                                  )}{" "}
                                  {Math.abs(k.change)}
                                </span>
                              </td>
                              <td>{k.volume}</td>
                              <td className="mono small-text">{k.page}</td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <>
                  <LiveKeywords
                    audit={audit}
                    history={history}
                    onConnect={() => navigate("Integrations")}
                    onEdit={configure}
                  />
                </>
              )}
            </section>
          )}
          {view === "Keywords" && (demo ? <SearchInsights audit={audit} kind="overlap" /> : <KeywordTargetMap key={audit.id} audit={audit} history={history} />)}
          {view === "Keywords" && !demo && <KeywordResearch key={audit.projectId ?? audit.id} audit={audit} />}
          {view === "Competitors" && !demo && !audit.synthetic && audit.status === "completed" &&
            <SiteCatalogCompetitors key={audit.id} auditId={audit.id} />}
          {view === "Competitors" && (
            <section className="panel report-panel">
              <div className="section-heading">
                <div>
                  <h2><UiText text={"Your search neighborhood"} /></h2>
                  <p><UiText text={"Domains appearing for the same search intent."} /></p>
                </div>
                <span className="small-chip">
                  {audit.synthetic
                    ? "EXAMPLE COMPARISON"
                    : audit.rankings?.some(
                          (r) => !r.error && r.results.length > 0,
                        )
                      ? "SERPAPI · OBSERVED"
                      : "NO SEARCH RESULTS YET"}
                </span>
              </div>
              {audit.synthetic ? (
                <>
                  <div className="competitor-insight">
                    <Lightbulb size={21} />
                    <p>
                      <strong>There’s room to own your niche.</strong> In this
                      example, focused product pages compete better than broad
                      collection pages. Verify this with live results before
                      changing your strategy.
                    </p>
                  </div>
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th><UiText text={"Domain"} /></th>
                          <th><UiText text={"Shared keywords"} /></th>
                          <th><UiText text={"Average position"} /></th>
                          <th><UiText text={"SEO score"} /></th>
                          <th><UiText text={"Source"} /></th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          {
                            name: "Form & Field",
                            host: "formandfield.example",
                            keywords: 5,
                            rank: 16.6,
                            score: 78,
                          },
                          {
                            name: "Grovemade",
                            host: "grovemade.example",
                            keywords: 4,
                            rank: 5.2,
                            score: 91,
                          },
                          {
                            name: "Ugmonk",
                            host: "ugmonk.example",
                            keywords: 3,
                            rank: 8.4,
                            score: 86,
                          },
                          {
                            name: "Orbitkey",
                            host: "orbitkey.example",
                            keywords: 3,
                            rank: 11.8,
                            score: 82,
                          },
                        ].map((c, i) => (
                          <tr key={c.host}>
                            <td>
                              <strong>
                                {c.name}
                                {i === 0 && (
                                  <span className="you-label">YOU</span>
                                )}
                              </strong>
                              <span className="table-sub">{c.host}</span>
                            </td>
                            <td>{c.keywords}</td>
                            <td>{c.rank}</td>
                            <td>
                              <div className="inline-score">
                                {c.score}
                                <span>
                                  <i style={{ width: `${c.score}%` }} />
                                </span>
                              </div>
                            </td>
                            <td className="muted">Synthetic fixture</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <LiveCompetitors
                  audit={audit}
                  history={history}
                  onConnect={() => navigate("Integrations")}
                />
              )}
            </section>
          )}
          {view === "Competitors" && <SearchInsights audit={audit} kind="opportunities" />}
          {view === "Competitors" && !demo && audit.projectId && (
            <PublicBacklinkIndex key={audit.projectId} projectId={audit.projectId}
              competitors={observedCompetitors(audit).slice(0, 3).map(row => row.domain).join(",")} />
          )}
          {view === "Competitors" && !demo && audit.id !== "empty" && <BacklinkIntelligence key={audit.url} projectUrl={audit.url} />}
          {view === "Fix prompt" && !demo && user && audit.status === "completed" && audit.id !== "empty" && (
            <nav className="prompt-tools" aria-label={t("Report tools")}>
              {([
                ["brief", "Repair brief"],
                ["drafts", "AI drafts"],
                ["branded", "Branded report"],
              ] as const).map(([tool, label]) => (
                <Link key={tool} href={hrefFor("Fix prompt", { tool })}
                  aria-current={promptTool === tool ? "page" : undefined}>
                  <UiText text={label} />
                </Link>
              ))}
            </nav>
          )}
          {view === "Fix prompt" && !active && promptTool === "drafts" && !demo && user && <SeoDraftPanel audit={audit} />}
          {view === "Fix prompt" && !active && promptTool === "branded" && !demo && user && audit.id !== "empty" && <ProReportTools audit={audit} userId={user.id} />}
          {view === "Fix prompt" && active && (
            <section className="panel report-panel">
              <h2><UiText text="Repair brief is available when the scan finishes." /></h2>
              <Link className="text-link" href={hrefFor("Overview")}><UiText text="View scan progress" /></Link>
            </section>
          )}
          {view === "Fix prompt" && !active && promptTool === "brief" && !hasPromptEvidence && (
            <section className="panel report-panel">
              <h2><UiText text="No findings to include." /></h2>
              <Link className="text-link" href={hrefFor("Issues")}><UiText text="View findings" /></Link>
            </section>
          )}
          {view === "Fix prompt" && !active && promptTool === "brief" && hasPromptEvidence && (
            <div className="prompt-layout">
              <section className="panel prompt-options">
                <h2><UiText text={v2Prompt ? "Included findings" : "Choose your focus"} /></h2>
                {googlePrompt && <p className="muted">Available Google Search Console evidence is included below the audit findings.</p>}
                <p>
                  <UiText text={v2Prompt ? "All observed issues and review items are included, even low-priority notices." : "Select findings to include. Leave all unchecked to include the full report."} />
                </p>
                <div className="prompt-selection">
                  {v2Prompt ? <ul className="prompt-included-list">
                    {includedV2Items.map(item => <li key={item.id}><strong dir="auto">{item.title}</strong><small><bdi>{item.rule}</bdi> · <UiText text={item.severity} /></small></li>)}
                  </ul> : promptItems.map((f) => (
                    <label key={f.id}>
                      <input
                        type="checkbox"
                        checked={selected.includes(f.id)}
                        onChange={() => toggleFinding(f.id)}
                      />
                      <span>
                        <strong>{f.title}</strong>
                        <small>
                          {f.rule} · {f.severity}
                        </small>
                      </span>
                    </label>
                  ))}
                </div>
              </section>
              <section className="panel prompt-preview">
                <div className="section-heading">
                  <h2>
                    <Code size={18} />
                    <UiText text={"Your repair brief"} />
                  </h2>
                  <div className="prompt-actions">
                    <button
                      className="btn"
                      onClick={() =>
                        saveFile(
                          "siteradar-repair-prompt.md",
                          prompt,
                          "text/markdown",
                        )
                      }
                    >
                      <DownloadSimple size={16} />
                      <UiText text={"Download .md"} />
                    </button>
                    <button className="btn primary" onClick={copyPrompt}>
                      <Copy size={16} />
                      <UiText text={"Copy prompt"} />
                    </button>
                  </div>
                </div>
                <pre tabIndex={0} aria-label={t("Your repair brief")}>{prompt}</pre>
              </section>
            </div>
          )}
          {view === "Audit history" && (
            <section className="panel report-panel">
              <div className="section-heading">
                <h2><UiText text={"Saved scans"} /></h2>
                <button className="btn" onClick={refreshHistory}>
                  <ArrowsClockwise size={15} />
                  <UiText text={"Refresh"} />
                </button>
              </div>
              {loadingHistory ? (
                <Empty icon={SpinnerGap} text="Loading saved scans…" />
              ) : historyError ? (
                <div className="empty-state">
                  <p>{historyError}</p>
                  <button className="btn" onClick={refreshHistory}>
                    <UiText text={"Retry"} />
                  </button>
                </div>
              ) : history.length ? (
                <div className="history-list">
                  {history.map((a) => (
                    <Link className="history-choice" key={a.id} href={demo?'/demo':workspaceHref('Overview',{auditId:a.id,scope:'audit'})}>
                      <span className="history-icon">
                        <GlobeHemisphereWest size={23} />
                      </span>
                      <div>
                        <strong>{a.name}</strong>
                        <span>
                          {new Date(a.createdAt).toLocaleString("en-GB", {
                            timeZone: "Asia/Jerusalem",
                          })}{" "}
                          · {a.pages.length} pages · {savedFindingCount(a)}{" "}
                          findings
                        </span>
                      </div>
                      <span
                        className={`status-pill ${["running", "queued"].includes(a.status) ? "pending" : ""}`}
                      >
                        <i />
                        {t(a.status)}
                      </span>
                      <ArrowRight size={17} />
                    </Link>
                  ))}
                </div>
              ) : (
                <Empty
                  icon={Clock}
                  text="Your audit history starts here."
                  detail="Run your first scan. Reports and evidence are saved in your account."
                />
              )}
              <Link className="example-history" href="/demo">
                <FileText size={19} />
                <span>Explore the Form & Field example report</span>
                <ArrowRight size={15} />
              </Link>
            </section>
          )}
          {view === "Integrations" && <IntegrationsPanel demo={demo} />}
          {view === "Integrations" && !demo && <GoogleSearchPanel projectUrl={audit.id === "empty" ? undefined : audit.url} history={history} />}
          {view === "Settings" && (
            <>
              <Settings
                initialName={workspaceName}
                onSave={setWorkspaceName}
                storageKey={`siteradar-workspace-${user?.id ?? "demo"}`}
              />
              <div className="account-actions">
                <Link className="btn" href="/pricing">
                  <UiText text="Pricing" />
                </Link>
                <Link className="btn" href="/docs/account-and-security">
                  <UiText text={"Account & security"} />
                </Link>
                {user && (
                  <button className="btn" onClick={signOut}>
                    <SignOut size={17} />
                    <UiText text={"Sign out"} />
                  </button>
                )}
              </div>
            </>
          )}
          <footer className="page-footer">
            <span>
              <span className="footer-mark">
                <Scan size={14} />
              </span>
              See clearly. Improve deliberately.
            </span>
            <span>
              {audit.synthetic
                ? "Example report · No live measurements"
                : `Report ${audit.id.slice(0, 8)} · Saved locally`}
              <span className="footer-dot">·</span>
              <button onClick={() => setHelpOpen(true)}>
                <UiText text={"How scoring works"} />
                <ArrowUpRight size={12} />
              </button>
            </span>
          </footer>
        </main>
      </div>
      <NewAudit
        open={newOpen}
        onOpenChange={setNewOpen}
        onCreated={created}
        initialConfig={scanConfig}
      />
      <Dialog.Root open={helpOpen} onOpenChange={setHelpOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="dialog-overlay" />
          <Dialog.Content className="dialog-content">
            <Dialog.Close
              className="icon-btn modal-close"
              aria-label="Close help"
            >
              <X size={20} />
            </Dialog.Close>
            <Dialog.Title>Evidence before advice.</Dialog.Title>
            <Dialog.Description>
              How to read a SiteRadar report.
            </Dialog.Description>
            <div className="help-content">
              <h3>Example vs. live reports</h3>
              <p>
                The Form & Field workspace is a synthetic example. Live reports
                contain observations from fetched HTML and never inherit example
                measurements.
              </p>
              <h3><UiText text={"What the scores mean"} /></h3>
              <p>
                Local category scores are rule-based heuristics: 100 minus
                severity-weighted findings per fetched page (critical 25, high
                14, medium 7, low 3). They are not search rankings or proof of
                compliance. The audit score is the average of available category
                scores. Lighthouse measures performance and automated
                accessibility on the first eligible page when the browser check succeeds.
              </p>
              <h3>What content readiness measures</h3>
              <p>
                GEO readiness checks structure and entity signals. It does not
                measure whether an AI engine mentions or cites your brand.
              </p>
              <h3>Your workspace is local</h3>
              <p>
                Reports are saved to your account on this server. Sessions
                protect access to your projects. Visit Pricing to view plans and
                manage your subscription.
              </p>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
function Metric({
  label,
  value,
  detail,
  icon: Icon,
  warning,
}: {
  label: string;
  value: string;
  detail: string;
  icon: Icon;
  warning?: boolean;
}) {
  return (
    <div className="metric">
      <div>
        <span><UiText text={label} /></span>
        <Icon size={17} />
      </div>
      <strong className={value.length > 6 ? "metric-text" : ""}>
        {value}
        {warning && (
          <span className="metric-warning">
            <Warning size={13} />
          </span>
        )}
      </strong>
      <p className={detail.startsWith("↑") ? "positive" : ""}><UiText text={detail} /></p>
    </div>
  );
}
function MiniBars({ value }: { value: number | null }) {
  return (
    <span className="mini-bars" aria-hidden="true">
      {[22, 35, 27, 44, 37, 53, 46, 64, 58, 75, 66, 84].map((h, i) => (
        <i
          key={i}
          style={{
            height: `${h}%`,
            opacity: value === null ? 0.15 : i < (value / 100) * 12 ? 1 : 0.2,
          }}
        />
      ))}
    </span>
  );
}
function Search({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const { t } = useUiLanguage();
  return (
    <label className="search-input">
      <MagnifyingGlass size={17} />
      <input
        aria-label={t(placeholder)}
        value={value}
        placeholder={t(placeholder)}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button aria-label={t("Clear search")} onClick={() => onChange("")}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}
function Empty({
  text,
  detail,
  icon: Icon = FileText,
  heading: Heading = "h3",
}: {
  text: string;
  heading?: "h2" | "h3";
  detail?: string;
  icon?: Icon;
}) {
  return (
    <div className="empty-state">
      <Icon size={34} />
      <Heading><UiText text={text} /></Heading>
      {detail && <p><UiText text={detail} /></p>}
    </div>
  );
}
function Settings({
  initialName,
  onSave,
  storageKey,
}: {
  initialName: string;
  onSave: (name: string) => void;
  storageKey: string;
}) {
  const [name, setName] = useState(initialName);
  return (
    <section className="panel settings-panel">
      <h2><UiText text={"Workspace preferences"} /></h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            localStorage.setItem(storageKey, name.trim());
            onSave(name.trim());
            toast.success("Workspace name saved on this device.");
          } catch {
            toast.error(
              "Browser storage is unavailable. Preferences could not be saved.",
            );
          }
        }}
      >
        <label>
          <UiText text={"Workspace name"} />
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={60}
          />
        </label>
        <label>
          <UiText text={"Storage location"} />
          <input value="data/siteradar.sqlite" readOnly />
        </label>
        <div className="notice">
          <ShieldCheck size={19} />
          <p>
            Saved projects and reports are private to your account.
          </p>
        </div>
        <button className="btn primary">
          <UiText text={"Save preferences"} />
          <Check size={16} />
        </button>
      </form>
    </section>
  );
}
