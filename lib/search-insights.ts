import type { Audit } from "./types";

export function searchInsights(audit: Audit) {
  const host = new URL(audit.url).hostname.replace(/^www\./, "");
  const isOwn = (domain: string) => domain === host || domain.endsWith(`.${host}`);
  const overlap = [];
  const opportunities = [];
  let observed = 0;
  for (const snapshot of audit.rankings ?? []) {
    if (audit.synthetic || snapshot.error || !snapshot.results.length) continue;
    observed++;
    const results = [...snapshot.results].sort((a, b) => a.position - b.position);
    const ownPages = new Map<string, (typeof results)[number]>();
    for (const result of results) {
      if (!isOwn(result.domain) || !URL.canParse(result.url)) continue;
      const url = new URL(result.url);
      // Fragments and HTTP/www variants refer to the same search landing page.
      const page = url.hostname.replace(/^www\./, "") + url.pathname + url.search;
      if (!ownPages.has(page)) ownPages.set(page, result);
    }
    const pages = [...ownPages.values()];
    if (pages.length > 1) overlap.push({ phrase: snapshot.phrase, pages });
    const ownPosition = pages[0]?.position;
    // A failed or incomplete slice cannot establish that the site was absent.
    if (!ownPosition && snapshot.coverageNote) continue;
    const competitor = results.find(result => !isOwn(result.domain) && (!ownPosition || result.position < ownPosition));
    if (competitor) opportunities.push({ phrase: snapshot.phrase, competitor, ownPosition, searched: snapshot.searched });
  }
  return { overlap, opportunities, observed };
}

export function previousKeywordPositions(audit: Audit, history: Audit[]) {
  const previous = new Map<string, NonNullable<Audit["rankings"]>[number]>();
  if (audit.synthetic) return previous;

  const { country, city, device, language } = audit.config;
  const origin = new URL(audit.url).origin;
  const current = new Map(audit.rankings?.map(rank => [rank.phrase, rank]));

  for (const older of history) {
    if (older.id === audit.id || older.synthetic || older.status !== "completed" ||
        older.config.country !== country || older.config.city !== city || older.config.device !== device || older.config.language !== language ||
        (audit.projectId && older.projectId && older.projectId !== audit.projectId) ||
        !URL.canParse(older.url) || new URL(older.url).origin !== origin) continue;

    for (const rank of older.rankings ?? []) {
      const latest = current.get(rank.phrase);
      if (!latest || latest.error || latest.position === null || rank.error || rank.position === null ||
          latest.context?.locationUsed !== rank.context?.locationUsed ||
          latest.context?.googleDomain !== rank.context?.googleDomain) continue;
      const checked = Date.parse(rank.checkedAt);
      if (!(checked < Date.parse(latest.checkedAt))) continue;
      const existing = previous.get(rank.phrase);
      if (!existing || checked > Date.parse(existing.checkedAt)) previous.set(rank.phrase, rank);
    }
  }
  return previous;
}

export function compareSearchCompetitors(audit: Audit, history: Audit[], domains: string[]) {
  if (audit.synthetic || !audit.rankings?.length || !domains.length) return null;
  const origin = new URL(audit.url).origin;
  const scope = audit.config;
  const observed = audit.rankings.filter(rank => !rank.error && !rank.coverageNote && rank.results.length);
  const previous = history.filter(other =>
    other.id !== audit.id && !other.synthetic && other.status === "completed" && other.createdAt < audit.createdAt &&
    (!audit.projectId || !other.projectId || other.projectId === audit.projectId) &&
    URL.canParse(other.url) && new URL(other.url).origin === origin &&
    other.config.country === scope.country && other.config.city === scope.city &&
    other.config.language === scope.language && other.config.device === scope.device,
  ).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).find(other =>
    other.rankings?.some(rank => !rank.error && !rank.coverageNote && rank.results.length),
  );
  if (!previous) return null;

  const earlier = new Map(previous.rankings!.filter(rank => !rank.error && !rank.coverageNote && rank.results.length)
    .map(rank => [rank.phrase, rank]));
  const pairs = observed.flatMap(rank => {
    const prior = earlier.get(rank.phrase);
    return prior && rank.context?.locationUsed === prior.context?.locationUsed &&
      rank.context?.googleDomain === prior.context?.googleDomain ? [{ prior, rank }] : [];
  });
  if (!pairs.length) return null;

  const bestPosition = (rank: (typeof observed)[number], domain: string) => {
    const positions = rank.results.filter(result => result.domain === domain).map(result => result.position);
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
