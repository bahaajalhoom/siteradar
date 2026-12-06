import { describe, expect, it } from "vitest";
import { explainAuditV2Score, scoreAuditV2, type AuditV2Report, type AuditV2Check } from "./audit-v2.ts";

const urls = Array.from({length: 100}, (_, i) => `https://example.test/${i}`);
const check = (overrides: Partial<AuditV2Check> = {}): AuditV2Check => ({
  ruleId: "EXAMPLE", category: "technical", title: "Example", description: "Measured",
  severity: "high", status: "observed", scope: "url", affectedUrls: [urls[0]], eligibleUrls: urls,
  impact: "indexing", confidence: 1, estimatedEffort: "small", recommendation: "Repair",
  evidence: [{url: urls[0], observedValue: "Example"}], dedupeKey: "example",
  ruleVersion: "2.0.0", source: "HTML", ...overrides,
});
const score = (checks: AuditV2Check[]) => scoreAuditV2({checks, sampleUrls: urls, siteCoverage: 1}).categories[0];

describe("audit v2 scoring", () => {
  it("scales by eligible URLs, templates and site scope, and deduplicates root causes", () => {
    expect(score([check()]).score).toBe(99.9);
    expect(score([check({scope:"template", affectedUrls: [...urls.slice(0,80), urls[0]]})]).score).toBe(92);
    expect(score([check({scope:"site"}), check({ruleId:"DERIVED", dedupeKey:"derived", rootCauseGroup:"example", scope:"site", severity:"critical"})]).score).toBe(80);
    expect(score([check(), check({affectedUrls:[urls[1]]})]).score).toBe(99.8);
  });

  it("bounds review confidence and never treats unknown, optional or externally unavailable evidence as a pass", () => {
    expect(score([check({scope:"site", status:"needs_review", confidence:1})]).score).toBe(94);
    expect(score([check({scope:"site", status:"unknown"})])).toMatchObject({score:null, state:"insufficient", unknownRules:["EXAMPLE"]});
    expect(score([check({scope:"site", status:"not_applicable", severity:"notice"})]).score).toBeNull();
    expect(scoreAuditV2({checks:[check({status:"passed"})],sampleUrls:[],siteCoverage:null}).overall.score).toBeNull();
  });

  it("keeps incomplete scans provisional, Lighthouse unavailable, and AIO outside the weighted score", () => {
    const result = scoreAuditV2({checks:[check({status:"passed"}),check({category:"aio",scope:"site"})],sampleUrls:urls,siteCoverage:null});
    expect(result.overall).toEqual({score:null,state:"insufficient",availableWeight:25});
    expect(result.categories.find(c=>c.category==="aio")?.score).toBe(90);
    expect(result.categories.find(c=>c.category==="performance")?.score).toBeNull();
    expect(result.categories[0]).toMatchObject({coverage:null,state:"provisional"});
  });
});

describe("audit v2 deduction explanation", () => {
  const savedReport = (checks: AuditV2Check[]): AuditV2Report => {
    const scoringInputs = {sampleUrls: urls, siteCoverage: 1, lab: 77, performanceEligible: 100};
    return {
      auditVersion: "2", ruleVersion: "2.0.0", measuredAt: "2026-12-06T00:00:00Z",
      ...scoreAuditV2({...scoringInputs, checks}), scoringInputs, checks,
      crawl: {discovered: 100, analyzed: 100, eligible: 100, coverage: 1, limits: {pages: 100, depth: null}, skipped: []},
      visibility: {organic: {observations: 0, latestAt: null, sources: []}, ai: {observations: 0, latestAt: null, sources: []}},
      baseline: {score: null, scores: []},
    };
  };

  it("shows the actual winning deduction once, its sample coverage, and separates AIO and Lighthouse", () => {
    const report = savedReport([
      check(),
      check({category: "content", ruleId: "ROOT", dedupeKey: "root", rootCauseGroup: "example",
        status: "needs_review", scope: "template", affectedUrls: [...urls.slice(0, 50), urls[0]]}),
      check({category: "aio", dedupeKey: "example", scope: "site", severity: "low"}),
      check({category: "performance", scope: "site", severity: "critical"}),
      check({severity: "notice", dedupeKey: "notice"}),
      check({status: "unknown", severity: "critical", dedupeKey: "not-tested"}),
    ]);
    expect(explainAuditV2Score(report)?.map(({check, penalty, affectedPages, eligiblePages}) =>
      [check.category, penalty, affectedPages, eligiblePages])).toEqual([["content", 3, 50, 100], ["aio", 2, 1, 100]]);
    expect(report.categories.find(row => row.category === "content")?.score).toBe(97);
    expect(report.categories.find(row => row.category === "performance")?.score).toBe(77);
  });

  it("does not invent point losses for old, inconsistent or unscored results", () => {
    const report = savedReport([check({category: "aio", scope: "site", eligibleUrls: [], affectedUrls: []})]);
    expect(explainAuditV2Score(report)).toEqual([]);
    expect(explainAuditV2Score({...report, scoringInputs: undefined})).toBeNull();
    expect(explainAuditV2Score({...report, ruleVersion: "2.1.0"})).toBeNull();
    expect(explainAuditV2Score({...report, categories: report.categories.map(row =>
      row.category === "aio" ? {...row, score: 90} : row)})).toBeNull();
  });
});
