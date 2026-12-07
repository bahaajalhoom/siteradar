"use client";

import { LoadSearchConsoleOpportunities, type PairedInput } from "./search-opportunity-map";
import { ContentDecayPanel } from "./content-decay-panel";
import { BrowserSearchConsole } from "./browser-search-console";
import { ReportDisclosure } from "./report-disclosure";
import Link from "next/link";
import { searchConsolePrompt, storePromptGoogleEvidence } from "@/lib/search-console-prompt";

import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { diagnoseDecline, type SearchMetrics, type SearchReport, type SearchRow } from "@/lib/diagnosis/decline";
import type { Audit } from "@/lib/types";
import { UiText, useUiLanguage } from "./ui-language";

const prefix = "/api/pro/google";
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 2 });
const signed = new Intl.NumberFormat(undefined, { signDisplay: "exceptZero", maximumFractionDigits: 2 });
const selectClass = "min-w-0 max-w-full rounded-md border border-[var(--border)] bg-white px-3 py-2";
const outcomes = {
  connected: "Google connected. Choose the properties you want to report on.",
  denied: "Google access was declined.",
  expired: "This authorization attempt is no longer valid. Sign in to the account that started it and connect again.",
  error: "Google could not complete authorization. Try connecting again.",
} as const;

type Service = "search" | "analytics";
type Connection = { granted: boolean; propertyId: string | null };
type Status = { queryPagePairs?: boolean; configured: boolean; connected: boolean; searchConsole: Connection; analytics: Connection };
type Properties = { properties: { id: string; label: string }[]; truncated?: boolean };
type Comparison<T> = { current: T | null; previous: T | null };
type Breakdown = "device" | "country";
type SearchBreakdownReport = { propertyId: string; breakdown: Breakdown; topRows: number; rows: SearchRow[] };
type AnalyticsMetrics = Record<
  "activeUsers" | "sessions" | "engagedSessions" | "engagementRate" | "screenPageViews" | "keyEvents",
  number | null
>;
type AnalyticsReport = Comparison<AnalyticsMetrics> & {
  propertyId: string;
  timeZone: string | null;
  thresholded: boolean;
  sampled: boolean;
};
type Resource<T> = { data: T; error?: never } | { data?: never; error: string };
type Metric<T> = { key: keyof T; label: string; rate?: boolean };

const searchMetrics: Metric<SearchMetrics>[] = [
  { key: "clicks", label: "Clicks" },
  { key: "impressions", label: "Impressions" },
  { key: "ctr", label: "Click-through rate", rate: true },
  { key: "position", label: "Average position" },
];
const analyticsMetrics: Metric<AnalyticsMetrics>[] = [
  { key: "activeUsers", label: "Active users" },
  { key: "sessions", label: "Sessions" },
  { key: "engagedSessions", label: "Engaged sessions" },
  { key: "engagementRate", label: "Engagement rate", rate: true },
  { key: "screenPageViews", label: "Views" },
  { key: "keyEvents", label: "Key events" },
];

async function googleRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(prefix + path, { ...init, cache: "no-store" });
  const payload = await response.json().catch(() => null) as { data?: T; error?: string } | null;
  if (!response.ok || !payload || payload.data === undefined) {
    throw new Error(payload?.error || "SiteRadar could not load Google reporting.");
  }
  return payload.data;
}

function useGoogleResource<T>(path: string | null, version: number, identity?: string | null) {
  const key = path && JSON.stringify([path, version, identity]);
  const [result, setResult] = useState<{ key: string; value: Resource<T> } | null>(null);

  useEffect(() => {
    if (!path || !key) return;
    const controller = new AbortController();
    googleRequest<T>(path, { signal: controller.signal }).then(
      (data) => { if (!controller.signal.aborted) setResult({ key, value: { data } }); },
      (error: Error) => { if (!controller.signal.aborted) setResult({ key, value: { error: error.message } }); },
    );
    return () => controller.abort();
  }, [key, path]);

  return result?.key === key ? result.value : null;
}

function matchingSearchProperty(properties: Properties["properties"], projectUrl?: string) {
  if (!projectUrl) return "";
  try {
    const project = new URL(projectUrl);
    if (!["http:", "https:"].includes(project.protocol)) return "";
    const prefixMatches = properties.filter(({ id }) => {
      if (id.startsWith("sc-domain:")) return false;
      const prefix = new URL(id);
      return project.origin === prefix.origin && project.href.startsWith(prefix.href);
    });
    if (prefixMatches.length) return prefixMatches.sort((a, b) => b.id.length - a.id.length)[0].id;
    return properties
      .filter(({ id }) => {
        if (!id.startsWith("sc-domain:")) return false;
        const domain = id.slice("sc-domain:".length).toLowerCase();
        return project.hostname === domain || project.hostname.endsWith("." + domain);
      })
      .sort((a, b) => b.id.length - a.id.length)[0]?.id ?? "";
  } catch {
    return "";
  }
}

function display(value: number | null | undefined, rate = false) {
  if (value == null) return "—";
  return (rate ? percent : number).format(value);
}

function difference(current: number | null | undefined, previous: number | null | undefined, rate = false) {
  if (current == null || previous == null) return "—";
  const change = (current - previous) * (rate ? 100 : 1);
  return signed.format(change) + (rate ? " pp" : "");
}

function MetricsTable<T extends Record<keyof T, number | null>>({
  name, metrics, current, previous,
}: Comparison<T> & { name: string; metrics: Metric<T>[] }) {
  return (
    <div className="table-scroll">
      <table aria-label={name}>
        <thead><tr>
          <th scope="col"><UiText text="Metric" /></th><th scope="col"><UiText text="Current" /></th>
          <th scope="col"><UiText text="Previous" /></th><th scope="col"><UiText text="Change" /></th>
        </tr></thead>
        <tbody>{metrics.map(({ key, label, rate }) => (
          <tr key={String(key)}>
            <th scope="row"><UiText text={label} /></th>
            <td><bdi>{display(current?.[key], rate)}</bdi></td>
            <td><bdi>{display(previous?.[key], rate)}</bdi></td>
            <td><bdi>{difference(current?.[key], previous?.[key], rate)}</bdi></td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function SearchBreakdown({ dimension, rows, open }: { dimension: "Page" | "Query" | "Device" | "Country"; rows: SearchRow[]; open?: boolean }) {
  const summaries = { Page: "Top pages", Query: "Top queries", Device: "Device comparison", Country: "Country comparison" };
  return (
    <details open={open} className="rounded-md border border-[var(--border)] p-3">
      <summary className="cursor-pointer font-semibold"><UiText text={summaries[dimension]} /></summary>
      {rows.length ? (
        <div className="table-scroll mt-3">
          <table aria-label={dimension + " comparisons"}>
            <thead><tr>
              <th scope="col"><UiText text={dimension} /></th>
              {searchMetrics.map(({ label }) => <th scope="col" key={label}><UiText text={label} /></th>)}
            </tr></thead>
            <tbody>{rows.map(({ key, current, previous }) => (
              <tr key={key}>
                <td className="min-w-36 max-w-80 wrap-anywhere"><bdi>{key}</bdi></td>
                {searchMetrics.map((metric) => (
                  <td className="whitespace-nowrap" key={metric.key}>
                    <strong>Current <bdi>{display(current?.[metric.key], metric.rate)}</bdi></strong>
                    <span className="table-sub">Previous <bdi>{display(previous?.[metric.key], metric.rate)}</bdi></span>
                    <span className="table-sub">Change <bdi>{difference(current?.[metric.key], previous?.[metric.key], metric.rate)}</bdi></span>
                  </td>
                ))}
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : <p className="mt-2"><UiText text="Google returned no rows for either period." /></p>}
    </details>
  );
}

function SearchOpportunities({ report }: { report: SearchReport }) {
  const drops = report.queries.flatMap(row => {
    const before = row.previous?.position;
    const after = row.current?.position;
    return before != null && after != null && after > before
      ? [{ phrase: row.key, before, after }] : [];
  }).sort((a, b) => (b.after - b.before) - (a.after - a.before)).slice(0, 10);
  const reviewCtr = (rows: SearchRow[]) => rows.flatMap(row => {
    const current = row.current;
    return current && current.impressions >= 100 && current.ctr < 0.02
      ? [{ key: row.key, impressions: current.impressions, ctr: current.ctr, position: current.position }] : [];
  }).sort((a, b) => b.impressions - a.impressions);
  const pageCtr = reviewCtr(report.pages).slice(0, 10);
  const ctrReviews = reviewCtr(report.queries).filter(row =>
    row.position != null && row.position >= 5 && row.position <= 20).slice(0, 10);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <section className="rounded-md border border-[var(--border)] p-3">
        <h3><UiText text="Queries to review for CTR" /></h3>
        <p className="muted"><UiText text="Positions 5–20 with at least 100 impressions and CTR below 2%." /></p>
        {ctrReviews.length ? <ul>{ctrReviews.map(({ key, impressions, ctr, position }) => (
          <li key={key} className="wrap-anywhere"><bdi>{key}</bdi> · {impressions} <UiText text="Impressions" /> · {display(ctr, true)} · #{display(position)}</li>
        ))}</ul> : <p><UiText text="No qualifying queries in the returned rows." /></p>}
      </section>
      <section className="rounded-md border border-[var(--border)] p-3">
        <h3><UiText text="Queries with declining average positions" /></h3>
        {drops.length ? <ul>{drops.map(({ phrase, before, after }) => (
          <li key={phrase} className="wrap-anywhere"><bdi>{phrase}</bdi> · <bdi>{display(before)} → {display(after)}</bdi></li>
        ))}</ul> : <p><UiText text="No qualifying queries in the returned rows." /></p>}
      </section>
      <section className="rounded-md border border-[var(--border)] p-3">
        <h3><UiText text="Pages to review for CTR" /></h3>
        <p className="muted"><UiText text="At least 100 impressions and CTR below 2%." /></p>
        {pageCtr.length ? <ul>{pageCtr.map(({ key, impressions, ctr }) => (
          <li key={key} className="wrap-anywhere"><bdi>{key}</bdi> · {impressions} <UiText text="Impressions" /> · {display(ctr, true)}</li>
        ))}</ul> : <p><UiText text="No qualifying pages in the returned rows." /></p>}
      </section>
    </div>
  );
}

const signalLabels = {
  impressions: "Fewer impressions",
  ctr: "Lower click-through rate",
  position: "Worse average position",
} as const;
type Diagnosis = ReturnType<typeof diagnoseDecline>;
const diagnosisLimit = 10;

function DeclineSignals({ signals }: { signals: NonNullable<Diagnosis["total"]>["signals"] }) {
  return signals.length
    ? <ul>{signals.map(signal => <li key={signal}><UiText text={signalLabels[signal]} /></li>)}</ul>
    : <p><UiText text="The available impression, CTR, and position comparisons show no decline." /></p>;
}

function DeclineDiagnosis({ diagnosis }: { diagnosis: Diagnosis }) {
  const { total, totalsComparable, snapshots, pages, queries } = diagnosis;
  return (
    <section className="grid gap-3 rounded-md border border-[var(--border)] p-3">
      <div>
        <h3><UiText text="Search decline diagnosis" /></h3>
        <p><UiText text="Search metrics and saved observations show what changed across the two periods. The cause remains unverified." /></p>
      </div>
      {total ? <div>
        <p><strong><UiText text="Property-wide click decline" /></strong> · <bdi>{display(total.previous.clicks)} → {display(total.current.clicks)}</bdi></p>
        <DeclineSignals signals={total.signals} />
      </div> : <p><UiText text={totalsComparable
        ? "Property-wide clicks held steady or increased."
        : "A property-wide comparison requires totals from both periods."} /></p>}
      {(pages.length > 0 || queries.length > 0) && (
        <div className="grid gap-3">
          <p><UiText text="Page and query diagnosis uses rows returned for both periods. Query metrics cover the selected property, and saved search snapshots are point-in-time observations." /></p>
          {snapshots
            ? <p><UiText text="Comparable saved audits" /> · <bdi>{snapshots.previousAt} → {snapshots.currentAt}</bdi> · <bdi>{snapshots.device}</bdi></p>
            : <p><UiText text="Saved evidence requires an authorized, comparable audit in each period for the selected site and property." /></p>}
          {pages.length > 0 && <div className="grid gap-2">
            <h4><UiText text="Pages losing clicks" /> ({Math.min(diagnosisLimit, pages.length)}/{pages.length})</h4>
            {pages.slice(0, diagnosisLimit).map(row => (
              <details className="rounded-md border border-[var(--border)] p-2" key={row.key}>
                <summary className="cursor-pointer wrap-anywhere"><bdi>{row.key}</bdi> · <bdi>{display(row.previous.clicks)} → {display(row.current.clicks)}</bdi> <UiText text="Clicks" /></summary>
                <div className="mt-2 grid gap-2">
                  <MetricsTable name={row.key + " Search Console metrics"} metrics={searchMetrics} {...row} />
                  <DeclineSignals signals={row.signals} />
                  {snapshots && (row.technical?.length ? <div>
                    <strong><UiText text="Saved page changes" /></strong>
                    <ul>{row.technical.map(change => (
                      <li className="wrap-anywhere" key={change.field}>
                        <UiText text={change.field} /> · <bdi>{change.previous}</bdi> → <bdi>{change.current}</bdi>
                        {change.evidence && <span className="table-sub"><bdi>{change.evidence}</bdi></span>}
                      </li>
                    ))}</ul>
                  </div> : <p><UiText text={row.technical
                    ? "The compared page snapshots show no changes in the checked technical fields."
                    : "Comparable crawl observations are unavailable for this URL."} /></p>)}
                </div>
              </details>
            ))}
          </div>}
          {queries.length > 0 && <div className="grid gap-2">
            <h4><UiText text="Queries losing clicks" /> ({Math.min(diagnosisLimit, queries.length)}/{queries.length})</h4>
            {queries.slice(0, diagnosisLimit).map(({ rival, ...row }) => (
              <details className="rounded-md border border-[var(--border)] p-2" key={row.key}>
                <summary className="cursor-pointer wrap-anywhere"><bdi>{row.key}</bdi> · <bdi>{display(row.previous.clicks)} → {display(row.current.clicks)}</bdi> <UiText text="Clicks" /></summary>
                <div className="mt-2 grid gap-2">
                  <MetricsTable name={row.key + " Search Console metrics"} metrics={searchMetrics} {...row} />
                  <DeclineSignals signals={row.signals} />
                  {rival ? <div className="wrap-anywhere">
                    <strong><UiText text="Saved search result comparison" /></strong>
                    <p><bdi>{rival.domain}</bdi> · <bdi>{rival.url}</bdi></p>
                    <p><UiText text="Rival position" /> · {rival.previous == null
                      ? <UiText text="Outside the saved results" />
                      : <bdi>#{display(rival.previous)}</bdi>} → <bdi>#{display(rival.current)}</bdi></p>
                    <p><UiText text="Site position" /> · <bdi>#{display(rival.ownPrevious)} → #{display(rival.ownCurrent)}</bdi></p>
                    <p><bdi>{rival.previousAt} → {rival.currentAt}</bdi> · <bdi>{rival.market}</bdi> · {rival.searched} <UiText text="organic results per snapshot" /></p>
                  </div> : snapshots && <p><UiText text="No comparable saved snapshots show a rival ahead for this query." /></p>}
                </div>
              </details>
            ))}
          </div>}
        </div>
      )}
      {!pages.length && !queries.length && <p><UiText text="No page or query with data in both returned periods shows fewer clicks." /></p>}
    </section>
  );
}

function ConnectedSearchPairs({projectUrl,property,days}:{projectUrl:string;property:string;days:number}) {
  async function load():Promise<PairedInput> {
    const pairs=await googleRequest<Omit<PairedInput["context"],"origin"|"projectUrl"> & Pick<PairedInput,"current"|"previous">>(
      `/search/report?days=${days}&view=query-page`);
    if(pairs.property!==property || !Array.isArray(pairs.current)||!Array.isArray(pairs.previous)||!pairs.days)
      throw new Error("Paired data is unavailable for this property.");
    const {current,previous,...context}=pairs;
    return {context:{...context,origin:new URL(projectUrl).origin,projectUrl},current,previous};
  }
  return <LoadSearchConsoleOpportunities key={JSON.stringify([projectUrl,property,days])} load={load}/>;
}

function SearchResults({ report, projectUrl, history }: { report: SearchReport; projectUrl?: string; history?: readonly Audit[] }) {
  const { current, previous } = report.periods;
  return (
    <div className="grid gap-3">
      <p>Current <bdi>{current.startDate} – {current.endDate}</bdi> · Previous <bdi>{previous.startDate} – {previous.endDate}</bdi> · Pacific time</p>
      {!report.totals.current && !report.totals.previous && <p><UiText text="Google returned no web search totals for either period." /></p>}
      <MetricsTable name="Search Console totals" metrics={searchMetrics} {...report.totals} />
      <p>Up to {report.topRows} rows by clicks from each period. A dash marks an unavailable value.</p>
      <ContentDecayPanel report={report} projectUrl={projectUrl} />
      <DeclineDiagnosis diagnosis={diagnoseDecline(report, projectUrl, history)} />
      <SearchOpportunities report={report} />
      <SearchBreakdown dimension="Page" rows={report.pages} />
      <SearchBreakdown dimension="Query" rows={report.queries} />
    </div>
  );
}

export function SearchConsoleOverview({ audit }: { audit: Audit }) {
  const projectUrl = audit.url;
  const [retry, setRetry] = useState(0);
  const status = useGoogleResource<Status>("/status", retry);
  const connection = status?.data;
  const property = connection?.searchConsole.propertyId;
  const matches = Boolean(property && matchingSearchProperty([{ id: property, label: property }], projectUrl));
  const response = useGoogleResource<SearchReport>(connection?.configured && connection.searchConsole.granted && matches ? "/search/report?days=28" : null, retry, property);
  const report = response?.data;
  const { current, previous } = report?.periods ?? {};
  useEffect(() => {
    if (status?.error || response?.error || (connection?.configured && (!connection.searchConsole.granted || !matches || (report && report.propertyId !== property)))) {
      storePromptGoogleEvidence(audit.id, {metrics:null, declines:null, indexing:null});
      return;
    }
    if (!report || !matches || report.propertyId !== property || !current || !previous) return;
    storePromptGoogleEvidence(audit.id, {
      metrics: report.totals.current ? `## Google Search Console — property-wide metrics\n${JSON.stringify({ property, periods: report.periods, totals: report.totals })}\nThese totals are context, not proof of a problem on any one page.` : null,
      declines: searchConsolePrompt(report.pages, projectUrl, `${current.startDate} – ${current.endDate}`, `${previous.startDate} – ${previous.endDate}`),
    });
  }, [audit.id, status?.error, response?.error, connection, report, matches, property, projectUrl, current, previous]);
  return <ReportDisclosure title="Google Search Console" caption="Search traffic and page-level repair suggestions">
    {connection?.configured && <Link className="btn mb-3" href="/app/settings/integrations">Manage connection</Link>}
    {!status && <p role="status">Checking Google connection…</p>}
    {status?.error && <p role="alert">{status.error}</p>}
    {connection && !connection.configured && <BrowserSearchConsole key={audit.id} projectUrl={projectUrl} audit={audit} />}
    {connection?.configured && !connection.searchConsole.granted && <p><UiText text="Connect Search Console in Integrations to load its data." /></p>}
    {connection?.configured && connection.searchConsole.granted && !matches && <p><UiText text="Choose the matching Google property in Integrations to show this project’s report." /></p>}
    {property && matches && connection?.configured && connection.queryPagePairs && connection.searchConsole.granted &&
      <ConnectedSearchPairs projectUrl={projectUrl} property={property} days={28} />}
    {matches && connection?.configured && connection.searchConsole.granted && !response && <p role="status">Loading Google search data…</p>}
    {response?.error && <p role="alert">{response.error}</p>}
    {(status?.error || response?.error) && <button className="btn" type="button" onClick={()=>setRetry(value=>value+1)}><UiText text="Retry Google reporting" /></button>}
    {report && matches && report.propertyId === property && current && previous && <div className="grid gap-3">
      <p>{current.startDate} – {current.endDate} compared with {previous.startDate} – {previous.endDate} · finalized property-wide Google totals</p>
      <MetricsTable name="Google Search Console totals" metrics={searchMetrics} {...report.totals} />
      <ContentDecayPanel report={report} projectUrl={projectUrl} />
    </div>}
  </ReportDisclosure>;
}

function AnalyticsResults({ report, days }: { report: AnalyticsReport; days: number }) {
  return (
    <div className="grid gap-3">
      <p><strong>Google Analytics 4</strong> · <bdi>{report.propertyId}</bdi> · Latest {days} days through yesterday · Previous {days} days{report.timeZone ? <> · <bdi>{report.timeZone}</bdi></> : null}</p>
      <p className="muted">GA4 sessions and events are separate from Search Console clicks and impressions.</p>
      {!report.current && !report.previous && <p><UiText text="Google returned no Analytics metrics for either period." /></p>}
      {report.thresholded && <p><UiText text="Google may withhold some data under privacy thresholds." /></p>}
      {report.sampled && <p><UiText text="This report includes sampled data." /></p>}
      <MetricsTable name="Google Analytics 4 totals" metrics={analyticsMetrics} current={report.current} previous={report.previous} />
    </div>
  );
}

function PropertyControl({
  service, properties, propertyId, projectUrl, pending, onSave,
}: {
  service: Service;
  properties: Resource<Properties> | null;
  propertyId: string | null;
  projectUrl?: string;
  pending: boolean;
  onSave: (id: string | null) => Promise<void>;
}) {
  const options = properties?.data?.properties ?? [];
  const suggested = service === "search" && !propertyId ? matchingSearchProperty(options, projectUrl) : "";
  const current = propertyId && options.find(({ id }) => id === propertyId);
  const name = service === "search" ? "Search Console property" : "GA4 property";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get("property");
    if (typeof value === "string" && (value.trim() || propertyId)) void onSave(value.trim() || null);
  }

  return (
    <div className="grid gap-3">
      {!properties && <p role="status">Loading properties…</p>}
      {properties?.error && <p role="alert">{properties.error}</p>}
      {properties?.data && !options.length && <p>Google did not list any accessible properties.</p>}
      {properties?.data?.truncated && <p>Only the first ten pages of GA4 accounts are listed. You can also enter a property ID.</p>}
      {(options.length > 0 || propertyId) && (
        <form className="flex min-w-0 flex-wrap items-end gap-2" onSubmit={submit}>
          <label className="grid min-w-0 max-w-full gap-1">
            <span>{name}</span>
            <select name="property" className={selectClass} key={propertyId ?? suggested} defaultValue={propertyId ?? suggested} disabled={pending}>
              <option value="">Choose a property</option>
              {propertyId && !current && <option value={propertyId}>{propertyId} (saved)</option>}
              {options.map(({ id, label }) => <option key={id} value={id}>{label === id ? label : label + " (" + id + ")"}</option>)}
            </select>
          </label>
          <button type="submit" className="btn" disabled={pending}>Save property</button>
          {propertyId && <button type="button" className="btn" disabled={pending} onClick={() => void onSave(null)}>Clear selection</button>}
        </form>
      )}
      {service === "analytics" && (
        <form className="flex flex-wrap items-end gap-2" onSubmit={submit}>
          <label className="grid gap-1">
            <span>Numeric GA4 property ID</span>
            <input name="property" className={selectClass} inputMode="numeric" pattern="[1-9][0-9]{0,18}" maxLength={19} required disabled={pending} />
          </label>
          <button type="submit" className="btn" disabled={pending}>Save property ID</button>
        </form>
      )}
    </div>
  );
}

export function GoogleSearchPanel({ projectUrl, history }: { projectUrl?: string; history?: readonly Audit[] } = {}) {
  const { t } = useUiLanguage();
  const [version, setVersion] = useState(0);
  const [days, setDays] = useState(28);
  const [breakdown, setBreakdown] = useState<Breakdown | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; error?: boolean }>();
  const status = useGoogleResource<Status>("/status", version);
  const connection = status?.data;
  const searchId = connection?.searchConsole.propertyId;
  const analyticsId = connection?.analytics.propertyId;
  const searchGranted = connection?.configured && connection.searchConsole.granted;
  const analyticsGranted = connection?.configured && connection.analytics.granted;
  const searchProperties = useGoogleResource<Properties>(searchGranted ? "/search/properties" : null, version);
  const analyticsProperties = useGoogleResource<Properties>(analyticsGranted ? "/analytics/properties" : null, version);
  const searchReport = useGoogleResource<SearchReport>(searchGranted && searchId ? "/search/report?days=" + days : null, version, searchId);
  const breakdownReport = useGoogleResource<SearchBreakdownReport>(
    searchGranted && searchId && breakdown ? `/search/report?days=${days}&breakdown=${breakdown}` : null,
    version, searchId);
  const analyticsReport = useGoogleResource<AnalyticsReport>(analyticsGranted && analyticsId ? "/analytics/report?days=" + days : null, version, analyticsId);
  const searchResults = searchReport?.data;
  const analyticsResults = analyticsReport?.data;

  useEffect(() => {
    const url = new URL(window.location.href);
    const outcome = url.searchParams.get("google");
    if (outcome && Object.hasOwn(outcomes, outcome)) {
      setFeedback({ message: outcomes[outcome as keyof typeof outcomes], error: outcome !== "connected" });
      url.searchParams.delete("google");
      window.history.replaceState(window.history.state, "", url);
    }
  }, []);

  function reload() {
    setVersion((value) => value + 1);
  }

  async function mutate(work: () => Promise<void>) {
    setBusy(true);
    setFeedback(undefined);
    try {
      await work();
    } catch (error) {
      setFeedback({ message: error instanceof Error ? error.message : "The Google request failed.", error: true });
    } finally {
      setBusy(false);
    }
  }

  function connect() {
    return mutate(async () => {
      const { authorizationUrl } = await googleRequest<{ authorizationUrl: string }>("/connect", { method: "POST" });
      const target = new URL(authorizationUrl);
      if (target.origin !== "https://accounts.google.com" || target.pathname !== "/o/oauth2/v2/auth") {
        throw new Error("The Google authorization URL is invalid.");
      }
      window.location.assign(target.href);
    });
  }

  function disconnect() {
    return mutate(async () => {
      const { revoked } = await googleRequest<{ revoked: boolean }>("/disconnect", { method: "POST" });
      setFeedback({
        message: revoked ? "Google disconnected." : "Google disconnected from SiteRadar. To remove the remaining grant, open your Google Account’s third-party access settings.",
        error: !revoked,
      });
      reload();
    });
  }

  function save(service: Service, propertyId: string | null) {
    return mutate(async () => {
      await googleRequest<Status>("/" + service + "/property", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ propertyId }),
      });
      setFeedback({ message: propertyId ? "Property saved." : "Property selection cleared." });
      reload();
    });
  }

  return (
    <section className="panel p-5">
      <div className="section-heading">
        <div>
          <h2><UiText text="Google reporting" /></h2>
          <p><UiText text="Connect Google to view read-only Search Console and Analytics 4 reports." /></p>
        </div>
        {(status?.error || connection?.connected) && (
          <button type="button" className="btn" onClick={reload} disabled={busy}><UiText text="Refresh Google status" /></button>
        )}
      </div>
      <div className="mt-4 grid gap-5">
        {!status && <p role="status"><UiText text="Checking the Google connection\u2026" /></p>}
        {status?.error && <p role="alert">{t(status.error)}</p>}
        {feedback && <p role={feedback.error ? "alert" : "status"}>{t(feedback.message)}</p>}
        {busy && <p role="status"><UiText text="Contacting Google\u2026" /></p>}
        {connection && !connection.configured && <BrowserSearchConsole projectUrl={projectUrl} />}
        {connection && (connection.configured || connection.connected) && (
          <div className="flex flex-wrap items-center gap-2">
            <strong><UiText text={connection.connected ? "Google connected" : "Google disconnected"} /></strong>
            {connection.configured && (
              <button type="button" className="btn primary" onClick={() => void connect()} disabled={busy}>
                <UiText text={connection.connected ? "Reconnect Google" : "Connect Google"} />
              </button>
            )}
            {connection.connected && <button type="button" className="btn" onClick={() => void disconnect()} disabled={busy}><UiText text="Disconnect Google" /></button>}
          </div>
        )}
        {connection?.configured && connection.connected && (
          <>
            {(searchId || analyticsId) && (
              <label className="flex flex-wrap items-center gap-2">
                <span><UiText text="Comparison period" /></span>
                <select className={selectClass} value={days} onChange={(event) => setDays(Number(event.target.value))}>
                  {[7, 28, 90].map((value) => <option key={value} value={value}>{value} days</option>)}
                </select>
              </label>
            )}
            <section className="grid gap-3 border-t border-[var(--border)] pt-4">
              <h3 className="text-base font-semibold">Search Console</h3>
              {searchGranted ? (
                <>
                  <PropertyControl service="search" properties={searchProperties} propertyId={searchId ?? null} projectUrl={projectUrl} pending={busy} onSave={(id) => save("search", id)} />
                  {searchId && <p>Web search for <bdi>{searchId}</bdi> · finalized data</p>}
                  {searchId && !searchReport && <p role="status"><UiText text="Loading Search Console report\u2026" /></p>}
                  {searchReport?.error && <p role="alert">{searchReport.error}</p>}
                  {searchResults && searchResults.propertyId === searchId && <SearchResults report={searchResults} projectUrl={projectUrl} history={history} />}
                  {searchId && <div className="grid gap-2">
                    <label className="flex flex-wrap items-center gap-2">
                      <UiText text="Break down Google Search results" />
                      <select className={selectClass} value={breakdown ?? ""} onChange={event => {
                        const value = event.target.value;
                        setBreakdown(value === "device" || value === "country" ? value : null);
                      }}>
                        <option value="">{t("Off")}</option>
                        <option value="device">{t("Device")}</option>
                        <option value="country">{t("Country")}</option>
                      </select>
                    </label>
                    {breakdown && !breakdownReport && <p role="status"><UiText text="Loading breakdown…" /></p>}
                    {breakdownReport?.error && <p role="alert">{breakdownReport.error}</p>}
                    {breakdownReport?.data && <SearchBreakdown key={breakdown} open
                      dimension={breakdownReport.data.breakdown === "device" ? "Device" : "Country"} rows={breakdownReport.data.rows} />}
                  </div>}
                </>
              ) : <p><UiText text="Reconnect Google and allow Search Console access to view this report." /></p>}
            </section>
            <section className="grid gap-3 border-t border-[var(--border)] pt-4">
              <h3 className="text-base font-semibold">Google Analytics 4</h3>
              {analyticsGranted ? (
                <>
                  <PropertyControl service="analytics" properties={analyticsProperties} propertyId={analyticsId ?? null} pending={busy} onSave={(id) => save("analytics", id)} />
                  {analyticsId && <p>Reporting for GA4 property <bdi>{analyticsId}</bdi></p>}
                  {analyticsId && !analyticsReport && <p role="status"><UiText text="Loading Google Analytics report\u2026" /></p>}
                  {analyticsReport?.error && <p role="alert">{analyticsReport.error}</p>}
                  {analyticsResults && analyticsResults.propertyId === analyticsId && <AnalyticsResults report={analyticsResults} days={days} />}
                </>
              ) : <p>Reconnect Google and allow Google Analytics access to view this report.</p>}
            </section>
          </>
        )}
      </div>
    </section>
  );
}

export default GoogleSearchPanel;
