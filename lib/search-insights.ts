import type { Audit, RankRecord } from "./types";
import { normalizeAiVisibilityDomain } from "./ai-visibility-insights";

type SearchResult = RankRecord["results"][number];
type Opportunity = {
  phrase: string;
  competitor: SearchResult;
  ownPosition?: number;
  ownUrl?: string;
  searched: number;
  checkedAt: string;
  context: RankRecord["context"];
};

const hostname = (host: string) => host.toLowerCase().replace(/^www\./, "");
const normalizeQuery = (phrase: string) => phrase.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();

function landingPage(value: string) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  // Ignore fragments and HTTP/www variants while preserving paths and query strings.
  return hostname(url.host) + url.pathname + url.search;
}

export function configuredKeywordSnapshots(audit: Audit) {
  const snapshots = new Map<string, RankRecord>();
  if (audit.synthetic || audit.status !== "completed") return snapshots;

  const keywords = new Set(audit.config.keywords);
  for (const rank of audit.rankings ?? []) {
    if (!keywords.has(rank.phrase)) continue;
    const existing = snapshots.get(rank.phrase);
    if (!existing || Date.parse(rank.checkedAt) > Date.parse(existing.checkedAt)) {
      snapshots.set(rank.phrase, rank);
    }
  }
  return snapshots;
}

function matchesConfiguredQuery(rank: RankRecord) {
  const displayed = rank.context?.queryDisplayed;
  return !displayed || normalizeQuery(displayed) === normalizeQuery(rank.phrase);
}

function hasCompleteResults(rank: RankRecord) {
  return !rank.error && !rank.coverageNote && matchesConfiguredQuery(rank) &&
    rank.results.length > 0 && rank.searched === rank.results.length &&
    rank.results.every(result => Number.isInteger(result.position) && result.position > 0 && landingPage(result.url));
}

function contextKey({ context }: RankRecord) {
  return context && JSON.stringify([context.googleDomain, context.requestedLocation, context.locationUsed]);
}

function comparableContexts(first: RankRecord, second: RankRecord) {
  const context = contextKey(first);
  return context !== undefined && context === contextKey(second) &&
    matchesConfiguredQuery(first) && matchesConfiguredQuery(second);
}

function comparableAudit(audit: Audit, other: Audit) {
  const { country, city, language, device } = audit.config;
  return other.id !== audit.id && !other.synthetic && other.status === "completed" &&
    (!audit.projectId || !other.projectId || audit.projectId === other.projectId) &&
    URL.canParse(other.url) && new URL(other.url).origin === new URL(audit.url).origin &&
    other.config.country === country && other.config.city === city &&
    other.config.language === language && other.config.device === device;
}

export function searchInsights(audit: Audit) {
  const host = hostname(new URL(audit.url).hostname);
  const isOwn = (domain: string) => hostname(domain) === host || hostname(domain).endsWith(`.${host}`);
  const overlap = [];
  const opportunities: Opportunity[] = [];
  const clusters = new Map<string, Map<string, Opportunity>>();
  let observed = 0;
  let comparable = 0;

  for (const snapshot of configuredKeywordSnapshots(audit).values()) {
    if (snapshot.error || !snapshot.results.length || !matchesConfiguredQuery(snapshot)) continue;
    observed++;
    const results = [...snapshot.results].sort((a, b) => a.position - b.position);
    const ownPages = new Map<string, SearchResult>();
    for (const result of results) {
      if (!isOwn(result.domain)) continue;
      const page = landingPage(result.url);
      if (page && !ownPages.has(page)) ownPages.set(page, result);
    }
    const pages = [...ownPages.values()];
    if (pages.length > 1) overlap.push({ phrase: snapshot.phrase, pages });

    const own = pages[0];
    if (!hasCompleteResults(snapshot) || (!own && snapshot.position !== null)) continue;
    comparable++;
    const competitor = results.find(result => !isOwn(result.domain) && (!own || result.position < own.position));
    if (!competitor) continue;

    const { phrase, searched, checkedAt, context } = snapshot;
    const opportunity = { phrase, competitor, ownPosition: own?.position, ownUrl: own?.url, searched, checkedAt, context };
    opportunities.push(opportunity);

    const market = contextKey(snapshot);
    if (market === undefined) continue;
    const key = JSON.stringify([market, landingPage(competitor.url)]);
    const cluster = clusters.get(key) ?? new Map<string, Opportunity>();
    const query = normalizeQuery(phrase);
    const existing = cluster.get(query);
    if (!existing || competitor.position < existing.competitor.position) cluster.set(query, opportunity);
    clusters.set(key, cluster);
  }

  const contentOpportunities = [...clusters.values()]
    .filter(cluster => cluster.size > 1)
    .map(cluster => {
      const queries = [...cluster.values()].sort((a, b) => a.competitor.position - b.competitor.position);
      return { competitor: queries[0].competitor, queries };
    })
    .sort((a, b) => b.queries.length - a.queries.length || a.competitor.position - b.competitor.position);

  return { overlap, opportunities, contentOpportunities, observed, comparable };
}

export function previousKeywordPositions(audit: Audit, history: Audit[]) {
  const previous = new Map<string, RankRecord>();
  const current = configuredKeywordSnapshots(audit);
  if (!current.size) return previous;

  for (const older of history) {
    if (!comparableAudit(audit, older)) continue;
    for (const rank of configuredKeywordSnapshots(older).values()) {
      const latest = current.get(rank.phrase);
      if (!latest || latest.error || latest.position === null || rank.error || rank.position === null ||
          !comparableContexts(latest, rank)) continue;
      const checked = Date.parse(rank.checkedAt);
      if (!(checked < Date.parse(latest.checkedAt))) continue;
      const existing = previous.get(rank.phrase);
      if (!existing || checked > Date.parse(existing.checkedAt)) previous.set(rank.phrase, rank);
    }
  }
  return previous;
}

type HistoryState = "ranked" | "not_returned" | "partial" | "failed" | "not_measured" | "different_context";

type HistoryRow = {
  auditId: string;
  at: string;
  current: boolean;
  state: HistoryState;
  rank: RankRecord | null;
  bestPage: SearchResult | null;
  switched: boolean;
};

export type KeywordSerpHistory = { phrase: string; rows: HistoryRow[]; sampled: number; switches: number };

const historyLimit = 12;
const providerOf = (rank: RankRecord) => rank.provider ?? "serpapi";

function observedOwnPage(rank: RankRecord, targetHost: string) {
  const pages = rank.results.filter(result => {
    if (!URL.canParse(result.url) || !Number.isInteger(result.position) || result.position <= 0) return false;
    const url = new URL(result.url);
    const host = hostname(url.hostname);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password &&
      (host === targetHost || host.endsWith("." + targetHost));
  });
  return pages.reduce<SearchResult | null>((best, result) =>
    best === null || result.position < best.position ? result : best, null);
}

/** Compare only saved responses for the same site, query, provider, locale, device and observed depth. */
export function keywordSerpHistory(audit: Audit, history: Audit[]): KeywordSerpHistory[] {
  if (audit.synthetic || audit.status !== "completed" || !URL.canParse(audit.url)) return [];
  const site = hostname(new URL(audit.url).hostname);
  const current = configuredKeywordSnapshots(audit);
  const priorAudits = history.filter(other =>
    comparableAudit(audit, other) && other.projectId === audit.projectId &&
    Date.parse(other.createdAt) < Date.parse(audit.createdAt),
  ).map(other => ({ audit: other, snapshots: configuredKeywordSnapshots(other) }));
  const savedAt = audit.completedAt ?? audit.createdAt;

  return [...new Set(audit.config.keywords)].map(phrase => {
    const now = current.get(phrase) ?? null;
    const cutoff = Date.parse(now?.checkedAt ?? savedAt);
    const earlier = priorAudits.flatMap(({ audit: other, snapshots }) => {
      const rank = snapshots.get(phrase);
      if (!rank || !(Date.parse(rank.checkedAt) < cutoff)) return [];
      return [{ auditId: other.id, at: rank.checkedAt, current: false, rank }];
    }).sort((a,b) => Date.parse(b.at) - Date.parse(a.at));
    const seen = new Set<number>();
    const window = [{ auditId: audit.id, at: now?.checkedAt ?? savedAt, current: true, rank: now }, ...earlier]
      .filter(item => {
        const at = Date.parse(item.at);
        if (!item.current && seen.has(at)) return false;
        seen.add(at);
        return true;
      }).slice(0, historyLimit);
    const reference = window.find(({ rank }) => rank && contextKey(rank) && hasCompleteResults(rank))?.rank;
    const rows: HistoryRow[] = window.map(item => {
      const rank = item.rank;
      const bestPage = rank && !rank.error && matchesConfiguredQuery(rank) ? observedOwnPage(rank, site) : null;
      const state: HistoryState = !rank ? "not_measured" : rank.error ? "failed" :
        !matchesConfiguredQuery(rank) ? "different_context" :
        !hasCompleteResults(rank) || (rank.position !== null && bestPage === null) ? "partial" :
        !reference || !comparableContexts(reference, rank) || providerOf(reference) !== providerOf(rank) ||
          rank.searched !== reference.searched ? "different_context" : bestPage ? "ranked" : "not_returned";
      return { ...item, state, bestPage, switched: false };
    });

    let previousPage: string | null = null;
    for (const row of [...rows].reverse()) {
      const page: string | null = row.state === "ranked" && row.bestPage ? landingPage(row.bestPage.url) : null;
      row.switched = page !== null && previousPage !== null && page !== previousPage;
      // An unmeasured, unsuccessful or unlike snapshot is not evidence for a direct switch.
      previousPage = page;
    }
    return { phrase, rows, sampled: rows.filter(row => row.state === "ranked" || row.state === "not_returned").length,
      switches: rows.filter(row => row.switched).length };
  });
}

function observedCompetitorHost(value: string) {
  if (!URL.canParse(value)) return null;
  const url = new URL(value);
  return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
    ? normalizeAiVisibilityDomain(url.hostname) : null;
}

/** Only a fully interpretable saved sample can establish changes in appearances. */
function comparableCompetitorRank(rank: RankRecord) {
  const context = rank.context;
  const positions = new Set(rank.results.map(result => result.position));
  return (rank.provider === "serpapi" || rank.provider === "dataforseo") &&
    Number.isFinite(Date.parse(rank.checkedAt)) &&
    !!context?.googleDomain?.trim() && !!context.locationUsed?.trim() &&
    !context.spellingSuggestion?.trim() && hasCompleteResults(rank) &&
    positions.size === rank.searched &&
    rank.results.every(result => observedCompetitorHost(result.url) !== null);
}

export function compareSearchCompetitors(audit: Audit, history: Audit[], domains: string[]) {
  const { country, language, device } = audit.config;
  if (!audit.projectId || !URL.canParse(audit.url) || !country?.trim() || !language?.trim() || !device?.trim()) return null;
  const observed = [...configuredKeywordSnapshots(audit).values()].filter(comparableCompetitorRank);
  if (!observed.length || !domains.length) return null;

  const earlierAudits = history.filter(other =>
    other.projectId === audit.projectId && comparableAudit(audit, other) &&
    Date.parse(other.createdAt) < Date.parse(audit.createdAt),
  ).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  for (const previous of earlierAudits) {
    const earlier = configuredKeywordSnapshots(previous);
    const pairs = observed.flatMap(rank => {
      const prior = earlier.get(rank.phrase);
      const ranks = new Set(rank.results.map(result => result.position));
      return prior && comparableCompetitorRank(prior) && prior.provider === rank.provider &&
        prior.searched === rank.searched && prior.results.every(result => ranks.has(result.position)) &&
        Date.parse(prior.checkedAt) < Date.parse(rank.checkedAt) &&
        comparableContexts(rank, prior) ? [{ prior, rank }] : [];
    });
    if (!pairs.length) continue;

    const bestPosition = (rank: RankRecord, domain: string) => {
      const positions = rank.results.filter(result => observedCompetitorHost(result.url) === domain).map(result => result.position);
      return positions.length ? Math.min(...positions) : null;
    };
    const rows = domains.slice(0, 3).map(domain => {
      let before = 0;
      let after = 0;
      let common = 0;
      let delta = 0;
      for (const pair of pairs) {
        const past = bestPosition(pair.prior, domain);
        const now = bestPosition(pair.rank, domain);
        if (past !== null) before++;
        if (now !== null) after++;
        if (past !== null && now !== null) {
          common++;
          delta += past - now;
        }
      }
      return { domain, before, after, averageChange: common ? delta / common : null };
    });
    const provenance = pairs.map(({prior, rank}) => ({
      phrase: rank.phrase, before: prior.checkedAt, after: rank.checkedAt,
      provider: rank.provider === "dataforseo" ? "DataForSEO" : "SerpApi",
      market: rank.context?.locationUsed ?? "", googleDomain: rank.context?.googleDomain ?? "",
      depth: rank.searched, language, device,
    }));
    return { previousAt: previous.createdAt, queries: pairs.length, rows, provenance };
  }
  return null;
}
