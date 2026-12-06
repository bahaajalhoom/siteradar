import { expect,it } from "vitest";
import { auditDomain, isVisibilityReadyAudit, organizeVisibilityReadiness, savedOverviewEvidence, visibilityAuditId } from "./visibility-readiness";
import type { AuditV2Report } from "./audit-v2";
const report = {
  auditVersion:"2",ruleVersion:"2.0.0",mode:"visible", measuredAt:"2026-12-06T12:00:00Z",
  categories:[{category:"technical",score:76.1},{category:"aeo",score:null},{category:"aio",score:0}],
  visibility:{aiQueries:[{engine:"Google AI Overview",phrase:"audit tools",siteCitations:1},{engine:"Google AI Mode",phrase:"audit tools",siteCitations:2}]}
} as AuditV2Report;
it("does not invent composite SEO scores or confuse zero and missing",()=>{
  const groups=organizeVisibilityReadiness(report);
  expect(groups.map(x=>x.id)).toEqual(["seo","geo","aio","aeo"]);
  expect(groups[0].rows[0].entry?.score).toBe(76.1);
  expect(groups[0].rows[1].entry).toBeNull();
  expect(groups[2].rows[0].entry?.score).toBe(0);
  expect(groups[3].rows[0].entry?.score).toBeNull();
  expect(savedOverviewEvidence(report).map(x=>x.engine)).toEqual(["Google AI Overview"]);
});
it("only shows completed real v2 snapshots and validates the audit link",()=>{
  const sample={id:"sample-audit",status:"completed",url:"https://www.siteradar.site/app",auditV2:report};
  expect(isVisibilityReadyAudit(sample)).toBe(true);
  expect(isVisibilityReadyAudit({...sample,synthetic:true})).toBe(false);
  expect(isVisibilityReadyAudit({...sample,auditV2:{...report,mode:"shadow"}})).toBe(false);
  expect(isVisibilityReadyAudit({...sample,status:"running"})).toBe(false);
  expect(auditDomain(sample.url)).toBe("siteradar.site");
  expect(auditDomain("https://name:secret@siteradar.site/")).toBeNull();
  expect(visibilityAuditId("../secrets")).toBeNull();
});
