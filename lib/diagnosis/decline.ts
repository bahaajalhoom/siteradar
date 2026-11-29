import { previousKeywordPositions, searchInsights } from "../search-insights";
import type { Audit, AuditPage } from "../types";

type DateRange = { startDate: string; endDate: string };
export type SearchMetrics = { clicks: number; impressions: number; ctr: number; position: number | null };
type Comparison<T> = { current: T | null; previous: T | null };
export type SearchRow = Comparison<SearchMetrics> & { key: string };
export type SearchReport = {
  propertyId: string;
  periods: { current: DateRange; previous: DateRange };
  topRows: number;
  totals: Comparison<SearchMetrics>;
  pages: SearchRow[];
  queries: SearchRow[];
};

type Signal = Exclude<keyof SearchMetrics, "clicks">;
type Decline = { previous: SearchMetrics; current: SearchMetrics; signals: Signal[] };
type TechnicalChange = { field: string; previous: string; current: string; evidence?: string };
type RivalObservation = {
  domain: string;
  url: string;
  previous: number | null;
  current: number;
  ownPrevious: number;
  ownCurrent: number;
  previousAt: string;
  currentAt: string;
  market: string;
  searched: number;
};

const pacificDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
});

function inPeriod(timestamp: string, period: DateRange) {
  const instant = Date.parse(timestamp);
  if (!Number.isFinite(instant)) return false;
  const localDate = pacificDate.format(instant);
  return localDate >= period.startDate && localDate <= period.endDate;
}

function webUrl(value?: string) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password) return null;
  url.hash = "";
  return url;
}

function inProperty(url: URL, propertyId: string) {
  if (propertyId.startsWith("sc-domain:")) {
    const domain = propertyId.slice("sc-domain:".length).toLowerCase();
    return Boolean(domain) && (url.hostname === domain || url.hostname.endsWith("." + domain));
  }
  const prefix = webUrl(propertyId);
  return Boolean(prefix && prefix.origin === url.origin && url.href.startsWith(prefix.href));
}

function compareClicks({ previous, current }: Comparison<SearchMetrics>): Decline | null {
  if (!previous || !current || current.clicks >= previous.clicks) return null;
  const signals: Signal[] = [];
  if (current.impressions < previous.impressions) signals.push("impressions");
  if (current.impressions > 0 && previous.impressions > 0 && current.ctr < previous.ctr) signals.push("ctr");
  if (current.position != null && previous.position != null && current.position > previous.position) signals.push("position");
  return { previous, current, signals };
}

function decliningRows(rows: SearchRow[]) {
  return rows.flatMap(row => {
    const decline = compareClicks(row);
    return decline ? [{ key: row.key, ...decline }] : [];
  }).sort((a, b) => (b.previous.clicks - b.current.clicks) - (a.previous.clicks - a.current.clicks));
}

function scanProfile(audit: Audit) {
  const { country, city, language, device, maxPages, maxDepth, includeUrls } = audit.config;
  return JSON.stringify([
    audit.ownerId, audit.projectId, webUrl(audit.url)?.href, webUrl(audit.config.url)?.href,
    country, city || "", language, device, maxPages, maxDepth, includeUrls ?? [],
  ]);
}

function auditPair(report: SearchReport, project: URL, history: readonly Audit[]) {
  const candidates = history.filter(audit => audit.config.authorized === true &&
    audit.status === "completed" && !audit.synthetic &&
    webUrl(audit.url)?.origin === project.origin && webUrl(audit.config.url)?.origin === project.origin)
    .sort((a, b) => Date.parse(b.completedAt ?? b.createdAt) - Date.parse(a.completedAt ?? a.createdAt));
  const capturedDuring = (audit: Audit, period: DateRange) =>
    inPeriod(audit.createdAt, period) && inPeriod(audit.completedAt ?? audit.createdAt, period);

  const previousByProfile = new Map<string, Audit>();
  for (const audit of candidates) {
    if (!capturedDuring(audit, report.periods.previous)) continue;
    const profile = scanProfile(audit);
    if (!previousByProfile.has(profile)) previousByProfile.set(profile, audit);
  }
  for (const current of candidates) {
    if (!capturedDuring(current, report.periods.current)) continue;
    const previous = previousByProfile.get(scanProfile(current));
    if (previous && previous.id !== current.id) return { previous, current };
  }
  return null;
}

function pageIndex(audit: Audit) {
  const pages = new Map<string, AuditPage>();
  for (const page of audit.pages) {
    const url = webUrl(page.url);
    if (url) pages.set(url.href, page);
  }
  return pages;
}

function comparePage(previous: AuditPage, current: AuditPage, before: Audit, after: Audit): TechnicalChange[] | null {
  if ((previous.rendered ?? before.browserRendered ?? false) !== (current.rendered ?? after.browserRendered ?? false)) return null;
  const changes: TechnicalChange[] = [];
  if (previous.status !== current.status) changes.push({
    field: "HTTP status", previous: String(previous.status), current: String(current.status),
  });
  if (previous.indexable !== current.indexable) {
    const noindex = after.findings.find(finding => finding.rule === "SEO-INDEX-001" &&
      finding.pages.length === 1 && finding.pages[0] === current.url);
    changes.push({
      field: "Crawl indexability", previous: previous.indexable ? "Indexable" : "Non-indexable",
      current: current.indexable ? "Indexable" : "Non-indexable",
      ...(noindex?.evidence ? { evidence: noindex.evidence } : {}),
    });
  }
  if ([previous.status, current.status].every(status => status >= 200 && status < 300)) {
    for (const [key, field] of [["canonical", "Declared canonical"], ["title", "Title"], ["description", "Meta description"]] as const) {
      if (previous[key] !== current[key]) changes.push({
        field, previous: previous[key] || "None declared", current: current[key] || "None declared",
      });
    }
  }
  return changes;
}

function rivalObservations(report: SearchReport, previous: Audit, current: Audit) {
  const earlier = previousKeywordPositions(current, [previous]);
  const rivals = new Map<string, RivalObservation>();

  for (const opportunity of searchInsights(current).opportunities) {
    const { phrase, competitor, ownPosition, ownUrl, checkedAt, searched, context } = opportunity;
    const prior = earlier.get(phrase);
    const rivalUrl = webUrl(competitor.url);
    const currentUrl = webUrl(ownUrl);
    const previousUrl = webUrl(prior?.url ?? undefined);
    if (!prior || prior.position == null || ownPosition == null || !context?.googleDomain ||
        prior.coverageNote || prior.searched !== searched || prior.results.length !== searched ||
        !inPeriod(checkedAt, report.periods.current) || !inPeriod(prior.checkedAt, report.periods.previous) ||
        !rivalUrl || inProperty(rivalUrl, report.propertyId) ||
        !currentUrl || !previousUrl || !inProperty(currentUrl, report.propertyId) || !inProperty(previousUrl, report.propertyId)) continue;
    if (!prior.results.every(result => Number.isInteger(result.position) && result.position > 0 && webUrl(result.url))) continue;
    const hostname = rivalUrl.hostname.replace(/^www\./, "");
    const previousPositions = prior.results.filter(result =>
      webUrl(result.url)?.hostname.replace(/^www\./, "") === hostname).map(result => result.position);
    rivals.set(phrase, {
      domain: rivalUrl.hostname, url: rivalUrl.href, previous: previousPositions.length ? Math.min(...previousPositions) : null,
      current: competitor.position, ownPrevious: prior.position, ownCurrent: ownPosition,
      previousAt: prior.checkedAt, currentAt: checkedAt, market: context.locationUsed || context.requestedLocation, searched,
    });
  }
  return rivals;
}

export function diagnoseDecline(report: SearchReport, projectUrl?: string, history: readonly Audit[] = []) {
  const pages = decliningRows(report.pages);
  const queries = decliningRows(report.queries);
  const project = webUrl(projectUrl);
  const pair = (pages.length || queries.length) && project && inProperty(project, report.propertyId)
    ? auditPair(report, project, history) : null;
  const before = pair && pageIndex(pair.previous);
  const after = pair && pageIndex(pair.current);
  const rivals = pair && queries.length ? rivalObservations(report, pair.previous, pair.current) : null;

  return {
    totalsComparable: report.totals.previous != null && report.totals.current != null,
    total: compareClicks(report.totals),
    snapshots: pair && {
      previousAt: pair.previous.completedAt ?? pair.previous.createdAt,
      currentAt: pair.current.completedAt ?? pair.current.createdAt,
      device: pair.current.config.device,
    },
    pages: pages.map(row => {
      const url = webUrl(row.key);
      const previous = url && before?.get(url.href);
      const current = url && after?.get(url.href);
      const technical = pair && url && url.origin === project?.origin && inProperty(url, report.propertyId) && previous && current
        ? comparePage(previous, current, pair.previous, pair.current) : null;
      return { ...row, technical };
    }),
    queries: queries.map(row => ({ ...row, rival: rivals?.get(row.key) ?? null })),
  };
}
