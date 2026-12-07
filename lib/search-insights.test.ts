import { expect, it } from "vitest";
import { exampleAudit } from "./example";
import { compareSearchCompetitors, keywordSerpHistory, previousKeywordPositions, searchInsights } from "./search-insights";
import type { RankRecord } from "./types";

it("uses distinct observed pages and avoids inferred absences in partial results", () => {
  const own = "example.com";
  const rival = "rival.example";
  const result = (domain: string, url: string, position: number) => ({ domain, url, position, title: "" });
  const competitor = result(rival, `https://${rival}/`, 1);
  const one = result(own, `https://${own}/one`, 3);
  const two = result(own, `https://${own}/two`, 5);
  const snapshot: RankRecord = {
    phrase: "observed", position: 3, url: one.url, checkedAt: "2026-11-29", searched: 4,
    results: [two, result(own, `http://www.${own}/one#intro`, 4), one, competitor],
  };
  const audit = {
    ...exampleAudit, synthetic: false, url: `https://${own}/`,
    config: { ...exampleAudit.config, keywords: ["observed", "partial"] },
    rankings: [snapshot, { ...snapshot, phrase: "partial", results: [competitor], searched: 1, coverageNote: "Partial" }],
  };
  expect(searchInsights(audit)).toMatchObject({
    observed: 2,
    overlap: [{ phrase: "observed", pages: [one, two] }],
    opportunities: [{ phrase: "observed", competitor, ownPosition: 3, searched: 4 }],
  });
  expect(searchInsights({ ...audit, synthetic: true })).toMatchObject({ observed: 0, overlap: [], opportunities: [], contentOpportunities: [] });
});

it("uses the newest older position with a matching search context", () => {
  const rank: RankRecord = {
    phrase: "example", position: 3, url: "https://example.com/", checkedAt: "2026-11-29",
    searched: 10, results: [], context: { requestedLocation: "Germany", locationUsed: "Germany", googleDomain: "google.com" },
  };
  const current = {
    ...exampleAudit, synthetic: false, url: "https://example.com/", rankings: [rank],
    config: { ...exampleAudit.config, keywords: [rank.phrase] },
  };
  const older = (id: string, checkedAt: string, position: number): typeof current => ({
    ...current, id, rankings: [{ ...rank, checkedAt, position }],
  });
  const matched = older("matched", "2026-11-26", 7);
  const differentDevice = older("mobile", "2026-11-28", 6);
  differentDevice.config = { ...current.config, device: current.config.device === "Mobile" ? "Desktop" : "Mobile" };
  const rewritten = older("rewritten", "2026-11-27", 5);
  rewritten.rankings[0].context = { ...rank.context!, queryDisplayed: "different query" };
  expect(previousKeywordPositions(current, [
    matched, older("oldest", "2026-11-25", 11), older("future", "2026-11-30", 1), differentDevice, rewritten,
  ]).get(rank.phrase)?.position).toBe(7);
});

const rival = { domain: "rival.example", url: "https://rival.example/guide", title: "Guide", position: 1 };
const own = { domain: "example.com", url: "https://example.com/details", title: "Details", position: 4 };
const context = { requestedLocation: "United States", locationUsed: "United States", googleDomain: "google.com" };

function snapshot(phrase: string, overrides: Partial<RankRecord> = {}): RankRecord {
  return {
    phrase, checkedAt: "2026-11-29T09:00:00Z", position: null, url: null,
    searched: 1, results: [rival], context, ...overrides,
  };
}

function savedAudit(keywords: string[], rankings: RankRecord[]) {
  return {
    ...exampleAudit, synthetic: false, url: "https://example.com/", createdAt: "2026-11-29T08:00:00Z",
    config: { ...exampleAudit.config, keywords }, rankings,
  };
}

it("reports keyword gaps only for complete snapshots of configured queries", () => {
  const audit = savedAudit(["missing", "trails", "query changed", "partial", "failed", "empty", "retried"], [
    snapshot("missing"),
    snapshot("trails", { position: 4, url: own.url, searched: 2, results: [own, rival] }),
    snapshot("query changed", { context: { ...context, queryDisplayed: "different phrase" } }),
    snapshot("partial", { coverageNote: "Partial" }),
    snapshot("failed", { error: "Provider unavailable" }),
    snapshot("empty", { searched: 0, results: [] }),
    snapshot("retried", { checkedAt: "2026-11-29T09:01:00Z", error: "Provider unavailable" }),
    snapshot("retried"),
    snapshot("unconfigured"),
  ]);

  expect(searchInsights(audit).opportunities).toEqual([
    expect.objectContaining({ phrase: "missing", competitor: rival, searched: 1, checkedAt: "2026-11-29T09:00:00Z" }),
    expect.objectContaining({ phrase: "trails", competitor: rival, ownPosition: 4, ownUrl: own.url }),
  ]);
});

it("clusters winning URLs across distinct queries in the same recorded market", () => {
  const variant = { ...rival, url: "http://www.rival.example/guide#intro", position: 2 };
  const audit = savedAudit(["guide", "how to guide", "other market", "other page"], [
    snapshot("guide"),
    snapshot("guide", { checkedAt: "2026-11-29T08:30:00Z" }),
    snapshot("how to guide", { results: [variant] }),
    snapshot("other market", { context: { ...context, locationUsed: "Canada" } }),
    snapshot("other page", { results: [{ ...rival, url: "https://rival.example/product" }] }),
  ]);

  expect(searchInsights(audit).contentOpportunities).toEqual([
    expect.objectContaining({
      competitor: rival,
      queries: [expect.objectContaining({ phrase: "guide" }), expect.objectContaining({ phrase: "how to guide" })],
    }),
  ]);
  expect(searchInsights({ ...audit, rankings: [snapshot("guide"), snapshot("guide")] }).contentOpportunities).toEqual([]);
});

it("benchmarks against the newest earlier audit with comparable queries and coverage", () => {
  const config = {provider:"dataforseo" as const, searched: 2, results: [rival, {...own, position:3}]};
  const audit = {...savedAudit(["tracked"], [snapshot("tracked",config)]),projectId:"competitors"};
  const earlier = (id: string, checkedAt: string, rank: RankRecord) => ({
    ...audit, id, createdAt: checkedAt, rankings: [{ ...rank, checkedAt }],
  });
  const baseline = earlier("baseline", "2026-11-25", snapshot("tracked", { ...config, results: [{ ...rival, position: 3, domain:"forged.example" }, {...own, position:1}] }));
  const otherQuery = earlier("different-query", "2026-11-28", snapshot("different"));
  otherQuery.config = { ...audit.config, keywords: ["different"] };
  const differentLocation = earlier("different-location", "2026-11-27", snapshot("tracked", {
    ...config, context: { ...context, locationUsed: "Canada" },
  }));
  const deeper = earlier("deeper", "2026-11-26", snapshot("tracked", {...config, results: [rival, own] }));
  const wrongProvider = earlier("wrong-provider", "2026-11-28T09:30Z", snapshot("tracked", {...config, provider:"serpapi"}));
  const missingProvider = earlier("missing-provider","2026-11-28T11:00Z",snapshot("tracked",{...config,provider:undefined}));
  const unverifiedMarket = earlier("requested","2026-11-28T12:00Z",snapshot("tracked",{...config,context:{...context,locationUsed:undefined}}));
  const duplicated = earlier("duplicate-positions","2026-11-28T13:00Z",snapshot("tracked",{...config,results:[rival,{...own,position:1}]}));
  const badUrl = earlier("private-url","2026-11-28T13:05Z",snapshot("tracked",{...config,results:[rival,{...own,position:3,url:"https://127.0.0.1/"}]}));
  const otherProject = {...earlier("other-project","2026-11-28T13:10Z",snapshot("tracked",config)),projectId:"other"};
  const incomparable = [otherQuery, differentLocation, deeper, wrongProvider, missingProvider, unverifiedMarket, duplicated, badUrl, otherProject];
  expect(compareSearchCompetitors(audit, incomparable, [rival.domain])).toBeNull();
  expect(compareSearchCompetitors(audit, [...incomparable, baseline], [rival.domain])).toEqual({
    previousAt: "2026-11-25", queries: 1,
    provenance:[{phrase:"tracked",before:"2026-11-25",after:"2026-11-29T09:00:00Z",provider:"DataForSEO",market:"United States",
      googleDomain:"google.com",depth:2,language:audit.config.language,device:audit.config.device}],
    rows: [{ domain: rival.domain, before: 1, after: 1, averageChange: 2 }],
  });
});

const tracked = "tracked keyword";
const rankedSnapshot = (picked: typeof own, overrides: Partial<RankRecord> = {}) => snapshot(tracked, {
  position: picked.position, url: picked.url, results: [rival, picked], searched: 2, ...overrides,
});
const differentOwn = { ...own, url: "https://example.com/guide", position: 6 };
function historyAudit(id: string, day: number, rank?: RankRecord) {
  const date = `2026-11-${String(day).padStart(2, "0")}`;
  return {
    ...savedAudit([tracked], rank ? [{ ...rank, checkedAt: date + "T09:00:00Z" }] : []),
    id, projectId: "one", createdAt: date + "T08:00:00Z", completedAt: date + "T09:01:00Z",
  };
}

it("shows real SERP history and flags only different canonicalized observed landing pages", () => {
  const current = historyAudit("today", 29, rankedSnapshot(differentOwn));
  const yesterday = historyAudit("yesterday", 28, rankedSnapshot(own));
  const variant = historyAudit("variant", 27, rankedSnapshot({
    ...own, url: "http://www.example.com/details#section", position: 5,
  }));
  expect(keywordSerpHistory(current, [variant, yesterday, current, yesterday])).toMatchObject([{
    phrase: tracked, sampled: 3, switches: 1,
    rows: [
      { auditId: "today", current: true, state: "ranked", bestPage: differentOwn, switched: true },
      { auditId: "yesterday", current: false, state: "ranked", bestPage: own, switched: false },
      { auditId: "variant", current: false, state: "ranked", switched: false },
    ],
  }]);
});

it("never equates failed, partial, mismatched or unmeasured snapshots to a ranking loss", () => {
  const now = historyAudit("now", 29);
  const current = historyAudit("current", 28, rankedSnapshot(differentOwn));
  const failed = historyAudit("failed", 27, rankedSnapshot(own, { error: "Provider unavailable" }));
  const absent = historyAudit("absent", 26, snapshot(tracked, {
    searched: 2, results: [rival, { ...own, domain: "example.com.lookalike.test", url: "https://example.com.lookalike.test/" }],
  }));
  const partial = historyAudit("partial", 25, rankedSnapshot(own, { coverageNote: "Partial" }));
  const differentProvider = historyAudit("provider", 24, rankedSnapshot(own, { provider: "dataforseo" }));
  const differentLocale = historyAudit("locale", 23, rankedSnapshot(own, { context: { ...context, locationUsed: "Canada" } }));
  const differentDepth = historyAudit("depth", 22, rankedSnapshot(own, { searched: 1, results: [own] }));
  const rewritten = historyAudit("rewritten", 21, rankedSnapshot(own, { context: { ...context, queryDisplayed: "something else" } }));
  const old = historyAudit("old", 19, rankedSnapshot(own));
  const otherProject = { ...historyAudit("other-project", 20, rankedSnapshot(own)), projectId: "another" };
  expect(keywordSerpHistory(now, [old, otherProject, rewritten, differentDepth, differentLocale, differentProvider, partial, absent, failed, current]))
    .toMatchObject([{ sampled: 3, switches: 0, rows: [
      { auditId: "now", state: "not_measured", bestPage: null },
      { auditId: "current", state: "ranked" },
      { auditId: "failed", state: "failed", bestPage: null },
      { auditId: "absent", state: "not_returned", bestPage: null },
      { auditId: "partial", state: "partial" },
      { auditId: "provider", state: "different_context" },
      { auditId: "locale", state: "different_context" },
      { auditId: "depth", state: "different_context" },
      { auditId: "rewritten", state: "different_context", bestPage: null },
      { auditId: "old", state: "ranked" },
    ] }]);
});

it("excludes demo or newer audits and bounds each keyword history to twelve stored checks", () => {
  const current = historyAudit("today", 29, rankedSnapshot(own));
  const future = historyAudit("future", 30, rankedSnapshot(own));
  const demo = { ...historyAudit("demo", 28, rankedSnapshot(own)), synthetic: true };
  const earlier = Array.from({ length: 14 }, (_, i) => historyAudit(`earlier-${i}`, i + 1, rankedSnapshot(own)));
  expect(keywordSerpHistory(current, [future, demo, ...earlier])[0].rows.map(row => row.auditId))
    .toEqual(["today", ...earlier.slice(-11).reverse().map(item => item.id)]);
  expect(keywordSerpHistory({ ...current, synthetic: true }, earlier)).toEqual([]);
});
