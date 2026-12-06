import { describe, expect, it } from "vitest";
import { contentDecay } from "./content-decay";
import type { SearchMetrics, SearchReport, SearchRow } from "./diagnosis/decline";

const project = "https://example.com/";
const metrics = (clicks: number, position: number | null = 5): SearchMetrics => ({
  clicks, impressions: 100, ctr: clicks / 100, position,
});
const row = (key: string, previous: number | null, current: number | null): SearchRow => ({
  key, previous: previous === null ? null : metrics(previous),
  current: current === null ? null : metrics(current),
});
const fixture = (pages: SearchRow[]): Pick<SearchReport, "propertyId" | "periods" | "pages"> => ({
  propertyId: "sc-domain:example.com", pages, periods: {
    previous: { startDate: "2026-11-09", endDate: "2026-11-15" },
    current: { startDate: "2026-11-16", endDate: "2026-11-22" },
  },
});

describe("Search Console content decay", () => {
  it("prioritizes absolute losses and keeps actual CTR, position, clicks and impressions", () => {
    const report = fixture([
      row(project + "large", 60, 45), row(project + "small", 8, 1),
      row(project + "steady", 12, 12), row(project + "gained", 0, 2), row(project + "zero", 2, 0),
    ]);
    expect(contentDecay(report, project)).toEqual(expect.objectContaining({
      state: "ready", days: 7, comparable: 5, unavailable: 0, candidates: [
        { url: project + "large", previous: metrics(60), current: metrics(45), clicksLost: 15, clickDrop: 0.25 },
        { url: project + "small", previous: metrics(8), current: metrics(1), clicksLost: 7, clickDrop: 0.875 },
        { url: project + "zero", previous: metrics(2), current: metrics(0), clicksLost: 2, clickDrop: 1 },
      ],
    }));
  });

  it("does not infer a decline from missing rows, ambiguous duplicates or invalid metrics", () => {
    const report = fixture([
      row(project + "new", null, 2), row(project + "missing", 30, null),
      row(project + "dup", 100, 0), row(project + "dup#bad", 10, 5),
      row(project + "invalid", 101, 10), row(project + "valid", 7, 2),
    ]);
    expect(contentDecay(report, project)).toMatchObject({
      state: "ready", comparable: 1, unavailable: 4,
      candidates: [{ url: project + "valid", clicksLost: 5 }],
    });
  });

  it("distinguishes a domain property's coverage from the active project origin", () => {
    const report = fixture([
      row(project + "guide/a", 20, 10), row(project + "guidelines/b", 20, 5),
      row("https://blog.example.com/other", 20, 5), row("https://example.com.evil.test/auth", 20, 5),
      row("ftp://example.com/file", 20, 5), row("https://user:secret@example.com/file", 20, 5),
    ]);
    expect(contentDecay(report, project)).toMatchObject({
      comparable: 2, unavailable: 0, candidates: [{ url: project + "guidelines/b" }, { url: project + "guide/a" }],
    });
    expect(contentDecay({ ...report, propertyId: project + "guide/" }, project + "guide/")).toMatchObject({
      comparable: 1, candidates: [{ url: project + "guide/a" }],
    });
    expect(contentDecay({ ...report, propertyId: "sc-domain:unrelated.test" }, project)).toEqual({ state: "incompatible_property" });
  });

  it("rejects unequal, overlapping, noncontiguous, and impossible dates", () => {
    const report = fixture([]);
    for (const current of [
      { startDate: "2026-11-16", endDate: "2026-11-20" },
      { startDate: "2026-11-15", endDate: "2026-11-21" },
      { startDate: "2026-11-17", endDate: "2026-11-23" },
      { startDate: "2026-11-31", endDate: "2026-12-07" },
    ]) expect(contentDecay({ ...report, periods: { ...report.periods, current } }, project)).toEqual({ state: "incompatible_periods" });
  });
});
