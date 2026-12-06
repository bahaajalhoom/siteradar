import { describe, expect, it } from "vitest";
import { analyzeSeoExperiment, type SeoExperiment } from "./seo-experiment";

const fixture = (): SeoExperiment => ({
  periods: {
    before: { start: "2026-10-01", end: "2026-10-28" },
    after: { start: "2026-11-01", end: "2026-11-28" },
  },
  counts: {
    control: { before: { clicks: 20, impressions: 1000 }, after: { clicks: 30, impressions: 1000 } },
    test: { before: { clicks: 10, impressions: 500 }, after: { clicks: 50, impressions: 1000 } },
  },
});

describe("SEO A/B experiment measurements", () => {
  it("compares observed CTR changes in percentage points, not raw clicks", () => {
    const analysis = analyzeSeoExperiment(fixture());
    expect(analysis).toMatchObject({ state: "ready", daysPerPeriod: 28,
      control: { before: 0.02, after: 0.03 }, test: { before: 0.02, after: 0.05 } });
    expect(analysis.state === "ready" && analysis.differenceInDifferences).toBeCloseTo(0.02);
  });

  it("preserves observed direction and allows zero clicks when impressions exist", () => {
    const input = fixture();
    input.counts.test.after.clicks = 0;
    const analysis = analyzeSeoExperiment(input);
    expect(analysis.state === "ready" && analysis.test.after).toBe(0);
    expect(analysis.state === "ready" && analysis.differenceInDifferences).toBeCloseTo(-0.03);
  });

  it("rejects missing exposure or impossible counts instead of fabricating CTR", () => {
    for (const [clicks, impressions] of [[0, 0], [2, 1], [-1, 10], [1.5, 10], [1, Infinity]]) {
      const input = fixture();
      input.counts.control.before = { clicks, impressions };
      expect(analyzeSeoExperiment(input)).toEqual({ state: "counts", cohort: "control", period: "before" });
    }
  });

  it("rejects overlap, unequal windows and impossible dates", () => {
    for (const after of [
      { start: "2026-10-28", end: "2026-11-24" },
      { start: "2026-11-01", end: "2026-11-27" },
      { start: "2026-11-31", end: "2026-12-28" },
    ]) {
      const input = fixture();
      input.periods.after = after;
      expect(analyzeSeoExperiment(input)).toEqual({ state: "periods" });
    }
  });
});
