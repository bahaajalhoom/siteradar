import type { SearchMetrics, SearchReport } from "./diagnosis/decline";

const day = 86_400_000;

function isoDay(date: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date)) return NaN;
  const instant = Date.parse(date + "T00:00:00Z");
  return Number.isFinite(instant) && new Date(instant).toISOString().slice(0, 10) === date ? instant : NaN;
}

function webUrl(raw: string | undefined) {
  if (!raw || !URL.canParse(raw)) return null;
  const url = new URL(raw);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
  return url;
}

function inProperty(url: URL, id: string) {
  if (id.startsWith("sc-domain:")) {
    const host = id.slice(10).toLowerCase();
    return Boolean(host) && (url.hostname === host || url.hostname.endsWith("." + host));
  }
  const prefix = webUrl(id);
  if (!prefix || prefix.origin !== url.origin) return false;
  return url.pathname === prefix.pathname || url.pathname.startsWith(prefix.pathname.endsWith("/") ? prefix.pathname : prefix.pathname + "/");
}

function usable(row: SearchMetrics | null): row is SearchMetrics {
  return Boolean(row && Number.isInteger(row.clicks) && row.clicks >= 0 && Number.isInteger(row.impressions) &&
    row.impressions >= row.clicks && Number.isFinite(row.ctr) && row.ctr >= 0 && row.ctr <= 1 &&
    (row.position === null || Number.isFinite(row.position) && row.position > 0));
}

export type DecayCandidate = {
  url: string;
  previous: SearchMetrics;
  current: SearchMetrics;
  clicksLost: number;
  clickDrop: number;
};

export function contentDecay(report: Pick<SearchReport, "propertyId" | "periods" | "pages">, projectUrl?: string) {
  const { current, previous } = report.periods;
  const [a, b, c, d] = [previous.startDate, previous.endDate, current.startDate, current.endDate].map(isoDay);
  if (![a, b, c, d].every(Number.isFinite) || b < a || d < c || d - c !== b - a || c - b !== day)
    return { state: "incompatible_periods" } as const;
  if (projectUrl && (!webUrl(projectUrl) || !inProperty(webUrl(projectUrl)!, report.propertyId)))
    return { state: "incompatible_property" } as const;

  const origin = webUrl(projectUrl)?.origin;
  const observations = new Map<string, (typeof report.pages)[number] | null>();
  for (const row of report.pages) {
    const url = webUrl(row.key);
    if (!url || !inProperty(url, report.propertyId) || (origin && url.origin !== origin)) continue;
    url.hash = "";
    // A duplicated page cannot be assigned an unambiguous comparison from this response.
    observations.set(url.href, observations.has(url.href) ? null : row);
  }
  let comparable = 0;
  const candidates: DecayCandidate[] = [];
  for (const [url, row] of observations) {
    if (!row || !usable(row.current) || !usable(row.previous)) continue;
    comparable++;
    const clicksLost = row.previous.clicks - row.current.clicks;
    if (clicksLost <= 0) continue;
    candidates.push({ url, previous: row.previous, current: row.current,
      clicksLost, clickDrop: clicksLost / row.previous.clicks });
  }
  candidates.sort((first, second) => second.clicksLost - first.clicksLost || second.clickDrop - first.clickDrop || first.url.localeCompare(second.url));
  return { state: "ready", days: (d - c) / day + 1, comparable, unavailable: observations.size - comparable, candidates } as const;
}
