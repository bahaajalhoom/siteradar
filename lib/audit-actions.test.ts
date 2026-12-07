import { expect, it } from "vitest";
import { actionRescanUrls, buildActionQueue, compareActionEvidence } from "./audit-actions";
import type { AuditV2Check, AuditV2Report } from "./audit-v2";

const home="https://example.test/", about=home+"about", blog=home+"blog";
const check: AuditV2Check = {
  ruleId:"SEO-INDEX-1",ruleVersion:"r1",category:"technical",title:"Indexability changed",
  description:"",severity:"critical",status:"observed",scope:"url",affectedUrls:[home],eligibleUrls:[home,about],
  evidence:[],impact:"indexing",confidence:.95,recommendation:"Review indexing",estimatedEffort:"small",
  dedupeKey:"indexability",source:"HTTP",
};
function report(checks:AuditV2Check[], ruleVersion="r1"):AuditV2Report {
  return {auditVersion:"2",ruleVersion,measuredAt:"2026-12-07T00:00:00Z",mode:"visible",checks,
    scoringInputs:{sampleUrls:[home,about],siteCoverage:null},categories:[],
    overall:{score:null,state:"insufficient",availableWeight:0},
    crawl:{startUrl:home,discovered:2,analyzed:2,eligible:2,coverage:null,limits:{pages:2,depth:null},skipped:[]},
    visibility:{organic:{observations:0,latestAt:null,sources:[]},ai:{observations:0,latestAt:null,sources:[]}},
    baseline:{score:null,scores:[]},
  };
}

it("groups only identical finding identities and keeps uncertainty out of critical priority",()=>{
  const other={...check,source:"Rendered HTML",confidence:.5,affectedUrls:[about]};
  const result=buildActionQueue([check,{...check,affectedUrls:[about]},other,{...check,ruleVersion:"r2",status:"needs_review"},
    {...check,severity:"notice"}, {...check,status:"unknown"}]);
  expect(result).toHaveLength(3);
  expect(result[0]).toMatchObject({priority:"critical",urls:[home,about],reach:1});
  expect(result.slice(1).map(x=>x.priority)).toEqual(["review","review"]);
});
it("requires matching explicit pass and observed evidence to show a regression or improvement",()=>{
  const passed={...check,status:"passed" as const,eligibleUrls:[home],affectedUrls:[]};
  const observed=report([check]);
  const clean=report([passed]);
  expect(compareActionEvidence(observed,clean)).toMatchObject({state:"compared",comparable:1,newIssues:[{url:home}],passedAgain:[]});
  expect(compareActionEvidence(clean,observed)).toMatchObject({state:"compared",passedAgain:[{url:home}],newIssues:[]});
  expect(compareActionEvidence(report([]),observed)).toMatchObject({comparable:0,passedAgain:[]});
  expect(compareActionEvidence(report([{...passed,source:"Other source"}]),observed)).toMatchObject({comparable:0});
  expect(compareActionEvidence(report([{...passed,eligibleUrls:[blog]}]),observed)).toMatchObject({comparable:0});
  expect(compareActionEvidence(report([passed,check]),observed)).toMatchObject({comparable:0});
  expect(compareActionEvidence(report([passed],"r2"),observed)).toMatchObject({state:"incompatible_rules"});
});
it("only sends valid same-origin links to the existing targeted scan dialog",()=>{
  expect(actionRescanUrls([home,home,about,"https://different.test/","http://example.test/",
    home+"a,b",home+"a?token=[redacted]",home+"#section"],new URL(home).origin)).toEqual([home,about]);
});
