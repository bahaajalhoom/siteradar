import { describe, expect, it } from "vitest";
import type { Audit, AuditPage, RankRecord } from "../types";
import { diagnoseDecline, type SearchMetrics, type SearchReport } from "./decline";

const projectUrl = "https://example.test/";
const url = projectUrl + "services";
const rival = "https://rival.test/services";
const before = { clicks: 50, impressions: 500, ctr: 0.1, position: 3 };
const after = { clicks: 20, impressions: 400, ctr: 0.05, position: 6 };
const metrics = { previous: before, current: after };
const report: SearchReport = {
  propertyId: "sc-domain:example.test",
  periods: {
    previous: { startDate: "2026-10-25", endDate: "2026-10-31" },
    current: { startDate: "2026-11-01", endDate: "2026-11-07" },
  },
  topRows: 25,
  totals: metrics,
  pages: [{ key: url, ...metrics }],
  queries: [{ key: "local services", ...metrics }],
};

function page(overrides: Partial<AuditPage> = {}): AuditPage {
  return {
    url, status: 200, title: "Services", description: "", h1: [], canonical: url,
    words: 100, issues: 0, indexable: true, rendered: true, schema: [], ...overrides,
  };
}

function audit(id: string, date: string, overrides: Partial<Audit> = {}): Audit {
  return {
    id, name: "Example", url: projectUrl, status: "completed", ownerId: "owner",
    projectId: "project", createdAt: date, completedAt: date, score: null, scores: [],
    pages: [page()], events: [], findings: [], config: {
      url: projectUrl, country: "US", language: "en", device: "mobile",
      authorized: true, maxPages: 10, keywords: ["local services"],
    },
    ...overrides,
  };
}

const previous = audit("before", "2026-10-31T22:00:00Z");
const current = audit("after", "2026-11-02T07:30:00Z", {
  pages: [page({ indexable: false, title: "Updated services" })],
});

function ranking(checkedAt: string, ownPosition: number, rivalPosition: number): RankRecord {
  return {
    phrase: "local services", position: ownPosition, checkedAt, searched: 2, url,
    context: { googleDomain: "google.com", requestedLocation: "US", locationUsed: "US" },
    results: [
      { domain: "example.test", position: ownPosition, url, title: "" },
      { domain: "rival.test", position: rivalPosition, url: rival, title: "" },
    ],
  };
}

describe("diagnoseDecline", () => {
  it("retains observed values and records the independent metric movements", () => {
    expect(diagnoseDecline(report, projectUrl).total).toMatchObject({
      ...metrics, signals: ["impressions", "ctr", "position"],
    });
  });

  it("uses only rows with clicks in both periods instead of imputing missing rows", () => {
    const missing = { ...report, totals: { previous: before, current: null }, pages: [{ key: url, previous: before, current: null }] };
    const result = diagnoseDecline(missing, projectUrl);
    expect(result.total).toBeNull();
    expect(result.pages).toEqual([]);
    expect(result.totalsComparable).toBe(false);
  });

  it("keeps page declines even if property clicks increased and omits CTR movement at zero impressions", () => {
    const zero: SearchMetrics = { clicks: 0, impressions: 0, ctr: 0, position: null };
    const result = diagnoseDecline({
      ...report, totals: { previous: after, current: before }, pages: [{ key: url, previous: before, current: zero }],
    }, projectUrl);
    expect(result.total).toBeNull();
    expect(result.pages[0]).toMatchObject({ current: zero, signals: ["impressions"] });
  });

  it("joins a page to comparable period snapshots with concrete before and after observations", () => {
    const result = diagnoseDecline(report, projectUrl, [previous, current]);
    expect(result.snapshots).toMatchObject({ previousAt: previous.createdAt, currentAt: current.createdAt });
    expect(result.pages[0].technical).toEqual([
      { field: "Crawl indexability", previous: "Indexable", current: "Non-indexable" },
      { field: "Title", previous: "Services", current: "Updated services" },
    ]);
  });

  it("surfaces the saved directive only when its evidence belongs to the matching page", () => {
    const finding: Audit["findings"][number] = {
      id: "directive", rule: "SEO-INDEX-001", title: "Noindex observed", category: "SEO",
      severity: "High", pages: [url], evidence: "X-Robots-Tag: noindex",
      recommendation: "", effort: "", kind: "Needs review",
    };
    const diagnostic = (pages: string[]) => diagnoseDecline(report, projectUrl, [
      previous, { ...current, findings: [{ ...finding, pages }] },
    ]).pages[0].technical?.[0];
    expect(diagnostic([url])?.evidence).toBe("X-Robots-Tag: noindex");
    expect(diagnostic([url, projectUrl])?.evidence).toBeUndefined();
  });

  it.each([
    ["another origin", { url: "http://example.test/" }],
    ["another project", { projectId: "other" }],
    ["another owner", { ownerId: "other" }],
    ["different device", { config: { ...previous.config, device: "desktop" } }],
    ["a different crawl limit", { config: { ...previous.config, maxPages: 20 } }],
    ["an audit without authorization", { config: { ...previous.config, authorized: false } }],
    ["synthetic history", { synthetic: true }],
    ["a partial audit", { status: "failed" }],
    ["a scan crossing the period boundary", { completedAt: "2026-11-01T08:00:00Z" }],
  ] satisfies [string, Partial<Audit>][])("excludes %s from saved evidence", (_, overrides) => {
    expect(diagnoseDecline(report, projectUrl, [{ ...previous, ...overrides }, current]).snapshots).toBeNull();
  });

  it("does not compare different page URLs or render modes, or attach audit evidence to a different property", () => {
    const history = [previous, current];
    const variants = [{ url: url + "?lang=en" }, { rendered: false }];
    for (const overrides of variants) {
      const modified = { ...previous, pages: [page(overrides)] };
      expect(diagnoseDecline(report, projectUrl, [modified, current]).pages[0].technical).toBeNull();
    }
    expect(diagnoseDecline({ ...report, propertyId: "https://example.test/other/" }, projectUrl, history).snapshots).toBeNull();
    expect(diagnoseDecline(report, "https://other.test/", history).snapshots).toBeNull();
  });

  it("limits saved page evidence to the selected origin and Search Console URL prefix", () => {
    const otherPage = "https://shop.example.test/services";
    const outOfPrefix = projectUrl + "services-old";
    expect(diagnoseDecline({ ...report, pages: [{ key: otherPage, ...metrics }] }, projectUrl, [previous, current]).pages[0].technical).toBeNull();
    expect(diagnoseDecline({ ...report, propertyId: url + "/", pages: [{ key: outOfPrefix, ...metrics }] }, url + "/", [previous, current]).pages[0].technical).toBeNull();
  });

  it("compares a saved rival for the same declining query in comparable search snapshots", () => {
    const earlier = ranking(previous.createdAt, 1, 2);
    const later = ranking(current.createdAt, 2, 1);
    const result = diagnoseDecline(report, projectUrl, [
      { ...previous, rankings: [earlier] }, { ...current, rankings: [later] },
    ]);
    expect(result.queries[0].rival).toMatchObject({
      domain: "rival.test", url: rival, previous: 2, current: 1,
      ownPrevious: 1, ownCurrent: 2, previousAt: earlier.checkedAt, currentAt: later.checkedAt, searched: 2,
    });
  });

  it.each([
    { checkedAt: "2026-11-08T09:00:00Z" },
    { phrase: "other query" },
    { coverageNote: "Partial" },
    { context: { googleDomain: "google.co.uk", requestedLocation: "UK" } },
  ] satisfies Partial<RankRecord>[])("omits mismatched search snapshots (%o)", overrides => {
    const result = diagnoseDecline(report, projectUrl, [
      { ...previous, rankings: [ranking(previous.createdAt, 1, 2)] },
      { ...current, rankings: [{ ...ranking(current.createdAt, 2, 1), ...overrides }] },
    ]);
    expect(result.queries[0].rival).toBeNull();
  });
});
