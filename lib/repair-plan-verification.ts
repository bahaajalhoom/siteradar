import type { Audit } from "./types";
import type { AuditV2Check, AuditV2Report } from "./audit-v2";
import { actionRescanUrls, buildActionQueue } from "./audit-actions";
import { maxPlanBytes, readRepairPlan } from "./repair-plan-io";

type ScopeAudit=Pick<Audit,"id"|"url"|"projectId"|"ownerId"|"config"|"status"|"synthetic"|"auditV2">;
type CheckEvidence="pass"|"issue"|"uncertain";
export type VerificationState="passed"|"still_observed"|"incomplete"|"manual_review";
type Row={
  key:string; title:string; ruleId:string; state:VerificationState;
  expected:number; passed:number; stillObserved:number; unmeasured:number;
};
type Failed={state:"invalid"|"no_baseline"|"context_changed"|"rules_changed"};
type Verified={state:"ready"; originalMeasuredAt:string; measuredAt:string; rows:Row[]; skipped:number};
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const origin=(value:string)=>URL.canParse(value)?new URL(value).origin:"";
const context=(a:ScopeAudit)=>JSON.stringify([a.config.country,a.config.city??"",a.config.language,a.config.device]);
function confident(check:AuditV2Check) {
  return check.scope==="url" && check.category!=="performance" && check.confidence>=.8 && !!check.source &&
    (check.status==="passed" || check.status==="observed");
}
function readings(report:AuditV2Report) {
  const sample=new Set(report.scoringInputs?.sampleUrls ?? []);
  const evidence=new Map<string,Map<string,CheckEvidence>>();
  for (const check of report.checks) {
    if(!confident(check)) continue;
    const key=JSON.stringify([check.category,check.ruleId,check.ruleVersion,check.source]);
    const affected=new Set(check.affectedUrls);
    const current=evidence.get(key)??new Map<string,CheckEvidence>();evidence.set(key,current);
    for(const url of check.eligibleUrls) {
      if(!sample.has(url)||(check.status==="observed"&&!affected.has(url))) continue;
      const observed=check.status==="observed"?"issue":"pass";
      const seen=current.get(url);
      current.set(url,seen&&seen!==observed?"uncertain":observed);
    }
  }
  return evidence;
}

export function verifyRepairPlan(text:string, current:ScopeAudit, history:readonly ScopeAudit[]):Failed|Verified {
  if(new TextEncoder().encode(text).byteLength>maxPlanBytes) return {state:"invalid"};
  let raw:unknown;
  try {raw=JSON.parse(text);} catch {return {state:"invalid"};}
  if(!record(raw)||raw.version!==2||typeof raw.auditId!=="string") return {state:"invalid"};
  const now=current.auditV2;
  if(!now||now.mode!=="visible"||current.status!=="completed"||current.synthetic||!current.projectId) return {state:"no_baseline"};
  const currentOrigin=origin(current.url);
  if(!currentOrigin||raw.origin!==currentOrigin||raw.auditId===current.id) return {state:"no_baseline"};
  const original=history.find(entry=>entry.id===raw.auditId && entry.projectId===current.projectId
    && origin(entry.url)===currentOrigin && entry.ownerId===current.ownerId && !entry.synthetic && entry.status==="completed");
  const before=original?.auditV2;
  if(!original||!before||before.mode!=="visible"||!(Date.parse(before.measuredAt)<Date.parse(now.measuredAt))) return {state:"no_baseline"};
  if(context(original)!==context(current)) return {state:"context_changed"};
  if(before.ruleVersion!==now.ruleVersion) return {state:"rules_changed"};
  const queue=buildActionQueue(before.checks);
  const imported=readRepairPlan(text,{auditId:original.id,origin:currentOrigin,measuredAt:before.measuredAt,ruleVersion:before.ruleVersion},queue);
  if(imported.state!=="ready") return {state:"invalid"};
  const after=readings(now);
  const oldSample=new Set(before.scoringInputs?.sampleUrls??[]);
  const rows:Row[]=[];
  let skipped=imported.skipped;
  for(const item of queue) {
    const task=imported.drafts[item.key];
    if(!task) continue;
    if(task.stage==="dismissed") {skipped++;continue;}
    const check=item.check;
    const sources=after.get(JSON.stringify([check.category,check.ruleId,check.ruleVersion,check.source]));
    const eligible=new Set(check.eligibleUrls);
    const permitted=new Set(actionRescanUrls(item.urls,currentOrigin));
    let passed=0,stillObserved=0;
    if(confident(check)) for(const url of item.urls) {
      if(!oldSample.has(url)||!eligible.has(url)||!permitted.has(url)) continue;
      const reading=sources?.get(url);
      if(reading==="pass") passed++;
      if(reading==="issue") stillObserved++;
    }
    const expected=item.urls.length;
    const state:VerificationState=!confident(check)||!expected?"manual_review"
      :stillObserved>0?"still_observed":passed===expected?"passed":"incomplete";
    rows.push({key:item.key,title:check.title,ruleId:check.ruleId,state,expected,passed,stillObserved,
      unmeasured:expected-passed-stillObserved});
  }
  return {state:"ready",originalMeasuredAt:before.measuredAt,measuredAt:now.measuredAt,rows,skipped};
}
