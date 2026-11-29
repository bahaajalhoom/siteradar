import type { Audit } from "./types";

export function compareAuditFindings(current: Audit, audits: Audit[]) {
  if (current.status !== "completed" || current.synthetic) return null;
  const previous = audits.filter(audit => audit.id !== current.id && audit.status === "completed" && !audit.synthetic &&
    audit.url === current.url && audit.config.device === current.config.device &&
    audit.config.maxPages === current.config.maxPages &&
    (audit.config.performancePages ?? 1) === (current.config.performancePages ?? 1) &&
    audit.createdAt < current.createdAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  if (!previous) return null;

  const successful = (audit: Audit) => new Map(audit.pages
    .filter(page => page.status >= 200 && page.status < 300)
    .map(page => [page.url, page.rendered ?? audit.browserRendered ?? false]));
  const previousUrls = successful(previous);
  const shared = new Set([...successful(current)]
    .filter(([url, rendered]) => previousUrls.get(url) === rendered).map(([url]) => url));
  if (!shared.size) return null;

  // Crawl-wide, AI, and browser-specific observations have their own evidence coverage.
  const rows = (audit: Audit) => audit.findings
    .filter(finding => finding.category !== "Performance" && !/^(LH-|AXE-|AI-|CRAWL-|AR-CRAWL-|SEO-JS-)/.test(finding.rule))
    .flatMap(finding => finding.pages.filter(url => shared.has(url))
    .map(url => ({ title: finding.title, rule: finding.rule, url })));
  const key = (row: { rule: string; url: string }) => JSON.stringify([row.rule, row.url]);
  const before = new Map(rows(previous).map(row => [key(row), row]));
  const after = new Map(rows(current).map(row => [key(row), row]));
  return {
    previous,
    pages: shared.size,
    newFindings: [...after].filter(([id]) => !before.has(id)).map(([, row]) => row),
    noLongerObserved: [...before].filter(([id]) => !after.has(id)).map(([, row]) => row),
  };
}
