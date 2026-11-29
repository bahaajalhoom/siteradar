"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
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
type Status = { configured: boolean; connected: boolean; searchConsole: Connection; analytics: Connection };
type Properties = { properties: { id: string; label: string }[]; truncated?: boolean };
type DateRange = { startDate: string; endDate: string };
type SearchMetrics = { clicks: number; impressions: number; ctr: number; position: number | null };
type Comparison<T> = { current: T | null; previous: T | null };
type SearchRow = Comparison<SearchMetrics> & { key: string };
type Breakdown = "device" | "country";
type SearchBreakdownReport = { propertyId: string; breakdown: Breakdown; topRows: number; rows: SearchRow[] };
type SearchReport = {
  propertyId: string;
  periods: { current: DateRange; previous: DateRange };
  topRows: number;
  totals: Comparison<SearchMetrics>;
  pages: SearchRow[];
  queries: SearchRow[];
};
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
  const losses = report.pages.flatMap(row => {
    if (!row.current || !row.previous?.clicks) return [];
    const drop = row.previous.clicks - row.current.clicks;
    const fraction = drop / row.previous.clicks;
    return fraction >= 0.3 ? [{ url: row.key, drop, fraction }] : [];
  }).sort((a, b) => b.drop - a.drop).slice(0, 10);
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
        <h3><UiText text="Pages losing clicks" /></h3>
        <p className="muted"><UiText text="At least 30% fewer clicks across comparable periods." /></p>
        {losses.length ? <ul>{losses.map(({ url, drop, fraction }) => (
          <li key={url} className="wrap-anywhere"><bdi>{url}</bdi> · <bdi>−{drop} ({display(fraction, true)})</bdi> <UiText text="Clicks" /></li>
        ))}</ul> : <p><UiText text="No qualifying pages in the returned rows." /></p>}
      </section>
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

function SearchResults({ report }: { report: SearchReport }) {
  const { current, previous } = report.periods;
  return (
    <div className="grid gap-3">
      <p>Current <bdi>{current.startDate} – {current.endDate}</bdi> · Previous <bdi>{previous.startDate} – {previous.endDate}</bdi> · Pacific time</p>
      {!report.totals.current && !report.totals.previous && <p><UiText text="Google returned no web search totals for either period." /></p>}
      <MetricsTable name="Search Console totals" metrics={searchMetrics} {...report.totals} />
      <p>Up to {report.topRows} rows by clicks from each period. A dash marks an unavailable value.</p>
      <SearchOpportunities report={report} />
      <SearchBreakdown dimension="Page" rows={report.pages} />
      <SearchBreakdown dimension="Query" rows={report.queries} />
    </div>
  );
}

function AnalyticsResults({ report, days }: { report: AnalyticsReport; days: number }) {
  return (
    <div className="grid gap-3">
      <p>Latest {days} days through yesterday · Previous {days} days{report.timeZone ? <> · <bdi>{report.timeZone}</bdi></> : null}</p>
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

export function GoogleSearchPanel({ projectUrl }: { projectUrl?: string } = {}) {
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
        {connection && !connection.configured && <p><UiText text="Google reporting is unavailable on this deployment." /></p>}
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
                  {searchResults && searchResults.propertyId === searchId && <SearchResults report={searchResults} />}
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
