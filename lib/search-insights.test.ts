import { expect, it } from "vitest";
import { exampleAudit } from "./example";
import { previousKeywordPositions, searchInsights } from "./search-insights";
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
    rankings: [snapshot, { ...snapshot, phrase: "partial", results: [competitor], searched: 1, coverageNote: "Partial" }],
  };
  expect(searchInsights(audit)).toEqual({
    observed: 2,
    overlap: [{ phrase: "observed", pages: [one, two] }],
    opportunities: [{ phrase: "observed", competitor, ownPosition: 3, searched: 4 }],
  });
  expect(searchInsights({ ...audit, synthetic: true })).toEqual({ observed: 0, overlap: [], opportunities: [] });
});

it("uses the newest older position with a matching search context", () => {
  const rank: RankRecord = {
    phrase: "example", position: 3, url: "https://example.com/", checkedAt: "2026-11-29",
    searched: 10, results: [], context: { requestedLocation: "Germany", locationUsed: "Germany", googleDomain: "google.com" },
  };
  const current = { ...exampleAudit, synthetic: false, url: "https://example.com/", rankings: [rank] };
  const older = (id: string, checkedAt: string, position: number): typeof current => ({
    ...current, id, rankings: [{ ...rank, checkedAt, position }],
  });
  const matched = older("matched", "2026-11-26", 7);
  const differentDevice = older("mobile", "2026-11-28", 6);
  differentDevice.config = { ...current.config, device: current.config.device === "Mobile" ? "Desktop" : "Mobile" };
  expect(previousKeywordPositions(current, [
    matched, older("oldest", "2026-11-25", 11), older("future", "2026-11-30", 1), differentDevice,
  ]).get(rank.phrase)?.position).toBe(7);
});
