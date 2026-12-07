import { expect, it } from "vitest";
import { readRepairPlan, repairPlanExport } from "./repair-plan-io";
import type { ActionItem } from "./audit-actions";
import type { AuditV2Check } from "./audit-v2";
import { comparePageSnapshots } from "./page-snapshot-comparison";
import type { Audit, AuditPage } from "./types";

const origin="https://example.test", home=origin+"/";
const scope={auditId:"audit-current", measuredAt:"2026-12-07T01:00:00Z",ruleVersion:"2.0.0",origin};
const entry={key:"safe-finding-key",urls:[home],priority:"high",reach:1,check:{ruleId:"SEO-TEST",source:"HTML",status:"observed"} as AuditV2Check} satisfies ActionItem;
const row={assignee:"Test owner",due:"2026-12-12",stage:"in_progress"} as const;

it("round-trips a plan scoped to the same report and never imports alternate URLs",()=>{
  const payload=repairPlanExport(scope,[entry],{[entry.key]:row});
  expect(readRepairPlan(JSON.stringify(payload),scope,[entry])).toEqual({state:"ready",drafts:{[entry.key]:row},skipped:0});
  expect(readRepairPlan(JSON.stringify(payload),{...scope,auditId:"different"},[entry])).toEqual({state:"different_audit"});
  const tasks=[{...payload.tasks[0],verificationUrls:["https://other.test/"]},
    {...payload.tasks[0],key:"unrelated"}, {...payload.tasks[0],key:"__proto__"}];
  expect(readRepairPlan(JSON.stringify({...payload,tasks}),scope,[entry])).toEqual({state:"ready",drafts:{[entry.key]:row},skipped:2});
  expect(readRepairPlan(JSON.stringify({...payload,tasks:[{...tasks[0],due:"2026-02-30"}]}),scope,[entry])).toMatchObject({state:"ready",skipped:1});
});
it("limits old files to exact unambiguous saved same-site findings",()=>{
  const task={...row,finding:"SEO-TEST",source:"HTML",evidenceStatus:"observed",verificationUrls:[home]};
  const file={version:1,auditMeasuredAt:scope.measuredAt,ruleVersion:scope.ruleVersion,tasks:[task]};
  expect(readRepairPlan(JSON.stringify(file),scope,[entry])).toMatchObject({state:"ready",drafts:{[entry.key]:row}});
  expect(readRepairPlan(JSON.stringify(file),scope,[entry,{...entry,key:"also-matches"}])).toEqual({state:"ready",drafts:{},skipped:1});
  expect(readRepairPlan(JSON.stringify({...file,tasks:[{...task,verificationUrls:["https://other.test/"]}]}),scope,[entry])).toMatchObject({state:"ready",skipped:1});
});
const page:AuditPage={url:home,status:200,title:"Old title",description:"",h1:["Heading"],canonical:home,words:1,issues:0,indexable:true,rendered:false,schema:["Product","Offer"]};
const older={id:"before",name:"Earlier test audit",projectId:"project",url:home,status:"completed",createdAt:"2026-12-06T00:00:00Z",
  config:{url:home,country:"US",language:"en",device:"Desktop",maxPages:5,keywords:[],authorized:true},
  pages:[page,{...page,url:home+"old-only"}],findings:[],score:null,scores:[],events:[]} satisfies Audit;
const present={...older,id:"current",createdAt:scope.measuredAt,pages:[{...page,title:"New title",schema:["Offer","Product"]},{...page,url:home+"new-only"}]};
it("compares only matching measured snapshots, ignores schema order, and does not call missing pages deleted",()=>{
  expect(comparePageSnapshots(present,[older])).toMatchObject({measured:1,newOnly:1,previousOnly:1,statusOnly:0,
    changes:[{kind:"title",url:home,before:"Old title",after:"New title"}]});
  expect(comparePageSnapshots(present,[{...older,config:{...older.config,device:"Mobile"}},{...older,projectId:"other"}])).toBeNull();
  expect(comparePageSnapshots({...present,pages:[{...present.pages[0],status:503},present.pages[1]]},[older]))
    .toMatchObject({statusOnly:1,changes:[{kind:"status",before:200,after:503}]});
  expect(comparePageSnapshots({...present,pages:[{...present.pages[0],rendered:true}]},[older]))
    .toMatchObject({statusOnly:1,changes:[]});
});
