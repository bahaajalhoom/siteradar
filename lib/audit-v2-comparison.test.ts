import { expect, it } from "vitest";
import { compareAuditV2Scores, previousAuditV2 } from "./audit-v2-comparison";
import type { AuditV2Report } from "./audit-v2";
import type { Audit } from "./types";

const url = "https://example.test/";
const previous: AuditV2Report = {
  auditVersion: "2", ruleVersion: "2.0.0", measuredAt: "2026-12-05T00:00:00Z", mode: "visible",
  overall: { score: 72, state: "measured", availableWeight: 100 },
  categories: [], checks: [], scoringInputs: { sampleUrls: [url, url+"about"], siteCoverage: 1 },
  crawl: { discovered: 2, analyzed: 2, eligible: 2, coverage: 1, limits: { pages: 5, depth: null }, skipped: [] },
  visibility: { organic: { observations: 0, latestAt: null, sources: [] }, ai: { observations: 0, latestAt: null, sources: [] } },
  baseline: { score: null, scores: [] },
};
const current = { ...previous, measuredAt: "2026-12-06T00:00:00Z", overall: { ...previous.overall, score: 80 } };
const audit = { id: "current", url, projectId: "project-a", status: "completed", auditV2: current } as Audit;
it("compares measured scores only for the same pages and rules", () => {
  expect(compareAuditV2Scores({ ...current, scoringInputs: { sampleUrls: [url+"about", url], siteCoverage: 1 } }, previous)).toEqual({ delta: 8 });
  expect(compareAuditV2Scores({ ...current, ruleVersion: "2.1.0" }, previous)).toEqual({ reason: "rules" });
  expect(compareAuditV2Scores({ ...current, scoringInputs: { sampleUrls: [url, url+"other"], siteCoverage: 1 } }, previous)).toEqual({ reason: "sample" });
  expect(compareAuditV2Scores({ ...current, scoringInputs: undefined }, previous)).toEqual({ reason: "sample" });
  expect(compareAuditV2Scores({ ...current, overall: { ...current.overall, state: "provisional" } }, previous)).toEqual({ reason: "coverage" });
  expect(compareAuditV2Scores({ ...current, overall: { ...current.overall, availableWeight: 80 } }, previous)).toEqual({ reason: "coverage" });
});
it("selects the newest older completed visible report from the same project and URL", () => {
  const older = { ...audit, id: "prior", auditV2: previous };
  expect(previousAuditV2(audit, [
    audit, { ...older, projectId: "other" }, { ...older, url: url+"different" },
    { ...older, auditV2: { ...previous, mode: "shadow" } },
    { ...older, auditV2: { ...previous, measuredAt: "2026-12-07T00:00:00Z" } }, older,
  ])).toBe(previous);
  expect(previousAuditV2(audit, [{ ...older, status: "failed" }])).toBeUndefined();
});
