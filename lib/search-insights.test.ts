import { expect, it } from "vitest";
import { exampleAudit } from "./example";
import { compareSearchCompetitors, previousKeywordPositions, searchInsights } from "./search-insights";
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
  const audit = savedAudit(["tracked"], [snapshot("tracked")]);
  const earlier = (id: string, checkedAt: string, rank: RankRecord) => ({
    ...audit, id, createdAt: checkedAt, rankings: [{ ...rank, checkedAt }],
  });
  const baseline = earlier("baseline", "2026-11-25", snapshot("tracked", { results: [{ ...rival, position: 3 }] }));
  const otherQuery = earlier("different-query", "2026-11-28", snapshot("different"));
  otherQuery.config = { ...audit.config, keywords: ["different"] };
  const differentLocation = earlier("different-location", "2026-11-27", snapshot("tracked", {
    context: { ...context, locationUsed: "Canada" },
  }));
  const deeper = earlier("deeper", "2026-11-26", snapshot("tracked", { searched: 2, results: [rival, own] }));

  expect(compareSearchCompetitors(audit, [otherQuery, differentLocation, deeper, baseline], [rival.domain])).toEqual({
    previousAt: "2026-11-25", queries: 1,
    rows: [{ domain: rival.domain, before: 1, after: 1, averageChange: 2 }],
  });
});
