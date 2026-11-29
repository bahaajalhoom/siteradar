import type { Audit, RankRecord } from "./types";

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

export function compareSearchCompetitors(audit: Audit, history: Audit[], domains: string[]) {
  const observed = [...configuredKeywordSnapshots(audit).values()].filter(hasCompleteResults);
  if (!observed.length || !domains.length) return null;

  const earlierAudits = history.filter(other =>
    comparableAudit(audit, other) && Date.parse(other.createdAt) < Date.parse(audit.createdAt),
  ).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  for (const previous of earlierAudits) {
    const earlier = configuredKeywordSnapshots(previous);
    const pairs = observed.flatMap(rank => {
      const prior = earlier.get(rank.phrase);
      return prior && hasCompleteResults(prior) && prior.searched === rank.searched &&
        Date.parse(prior.checkedAt) < Date.parse(rank.checkedAt) &&
        comparableContexts(rank, prior) ? [{ prior, rank }] : [];
    });
    if (!pairs.length) continue;

    const bestPosition = (rank: RankRecord, domain: string) => {
      const positions = rank.results.filter(result => hostname(result.domain) === hostname(domain)).map(result => result.position);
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
    return { previousAt: previous.createdAt, queries: pairs.length, rows };
  }
  return null;
}
