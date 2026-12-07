import { expect, it } from "vitest";
import type { AuditV2Check, AuditV2Report } from "./audit-v2";
import { buildActionQueue } from "./audit-actions";
import { repairPlanExport } from "./repair-plan-io";
import { verifyRepairPlan } from "./repair-plan-verification";
import type { Audit } from "./types";

const url="https://example.test/", about=url+"about";
const check:AuditV2Check={ruleId:"SEO-EXAMPLE",ruleVersion:"2.0.0",category:"technical",title:"Indexability changed",description:"",
  severity:"high",status:"observed",scope:"url",affectedUrls:[url,about],eligibleUrls:[url,about],evidence:[],impact:"indexing",confidence:.95,
  recommendation:"Review the saved issue.",estimatedEffort:"small",dedupeKey:"SEO-EXAMPLE",source:"HTTP"};
function report(measuredAt:string,checks:AuditV2Check[],sampleUrls=[url,about]):AuditV2Report {
  return {auditVersion:"2",ruleVersion:"2.0.0",mode:"visible",measuredAt,checks,scoringInputs:{sampleUrls,siteCoverage:null},
    overall:{score:null,state:"insufficient",availableWeight:25},categories:[],
    crawl:{discovered:null,analyzed:sampleUrls.length,eligible:sampleUrls.length,coverage:null,limits:{pages:2,depth:null},skipped:[]},
    visibility:{organic:{observations:0,latestAt:null,sources:[]},ai:{observations:0,latestAt:null,sources:[]}},baseline:{score:null,scores:[]}};
}
const before=report("2026-12-06T00:00:00Z",[check]);
const previous:Audit={id:"earlier",projectId:"project",ownerId:"owner",status:"completed",createdAt:before.measuredAt,auditV2:before,
  name:"example",url,config:{url,country:"US",language:"English",device:"Desktop",maxPages:2,keywords:[],authorized:true},
  score:null,scores:[],events:[],findings:[],pages:[]};
const current=(checks:AuditV2Check[],sample?:string[]):Audit=>({...previous,id:"later",auditV2:report("2026-12-07T00:00:00Z",checks,sample)});
const queue=buildActionQueue(before.checks);
const plan=repairPlanExport({auditId:previous.id,origin:new URL(url).origin,measuredAt:before.measuredAt,ruleVersion:before.ruleVersion},queue,{
  [queue[0].key]:{assignee:"QA",due:"",stage:"ready_to_verify"},
});
const file=JSON.stringify(plan);
const passes={...check,status:"passed" as const,affectedUrls:[]};

it("verifies only when every original affected URL explicitly passes the same check",()=>{
  expect(verifyRepairPlan(file,current([passes]),[previous])).toMatchObject({state:"ready",rows:[{state:"passed",expected:2,passed:2,unmeasured:0}]});
  expect(verifyRepairPlan(file,current([passes],[url]),[previous])).toMatchObject({state:"ready",rows:[{state:"incomplete",passed:1,unmeasured:1}]});
  expect(verifyRepairPlan(file,current([]),[previous])).toMatchObject({rows:[{state:"incomplete",passed:0,unmeasured:2}]});
  expect(verifyRepairPlan(file,current([check]),[previous])).toMatchObject({rows:[{state:"still_observed",stillObserved:2}]});
});
it("refuses unrelated reports and rule/context changes and ignores file-supplied URLs",()=>{
  expect(verifyRepairPlan(file,current([passes]),[{...previous,ownerId:"other"}])).toEqual({state:"no_baseline"});
  expect(verifyRepairPlan(file,{...current([passes]),config:{...previous.config,device:"Mobile"}},[previous])).toEqual({state:"context_changed"});
  const audit=current([passes]);
  expect(verifyRepairPlan(file,{...audit,auditV2:{...audit.auditV2!,ruleVersion:"3.0.0"}},[previous])).toEqual({state:"rules_changed"});
  const tampered={...plan,tasks:[{...plan.tasks[0],verificationUrls:[url]}]};
  expect(verifyRepairPlan(JSON.stringify(tampered),current([passes],[url]),[previous])).toMatchObject({rows:[{state:"incomplete",expected:2}]});
  expect(verifyRepairPlan(file,current([passes,{...check,affectedUrls:[url]}]),[previous])).toMatchObject({rows:[{state:"incomplete",passed:1,unmeasured:1}]});
});
