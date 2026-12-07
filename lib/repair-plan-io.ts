import { actionRescanUrls, actionStages, type ActionDraft, type ActionItem, type ActionStage } from "./audit-actions";

export type PlanScope={auditId:string; measuredAt:string; ruleVersion:string; origin:string};
export const maxPlanBytes=2 * 1024 * 1024;
const maxTasks=1000;
const record=(value:unknown):value is Record<string,unknown> => !!value && typeof value==="object" && !Array.isArray(value);
const isoDate=(value:string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+"T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value;
};
const cleanDraft=(item:Record<string,unknown>):ActionDraft|null => {
  if (typeof item.assignee!=="string" || item.assignee.length>80 || /[\u0000-\u001f\u007f]/.test(item.assignee)
    || typeof item.due!=="string" || (item.due!==""&&!isoDate(item.due))
    || typeof item.stage!=="string" || !actionStages.includes(item.stage as ActionStage)) return null;
  return {assignee:item.assignee,due:item.due,stage:item.stage as ActionStage};
};
type PlanImport={state:"invalid"|"different_audit"} | {state:"ready"; drafts:Record<string,ActionDraft>; skipped:number};

export function repairPlanExport(scope:PlanScope, queue:readonly ActionItem[], drafts:Readonly<Record<string,ActionDraft>>) {
  return {
    version:2, auditId:scope.auditId, origin:scope.origin, auditMeasuredAt:scope.measuredAt, ruleVersion:scope.ruleVersion,
    tasks:queue.filter(row=>Object.hasOwn(drafts,row.key)).map(row=>({
      key:row.key, finding:row.check.ruleId, source:row.check.source,
      priority:row.priority, evidenceStatus:row.check.status, affectedPages:row.urls.length,
      recommendation:row.check.recommendation,
      verificationUrls:actionRescanUrls(row.urls,scope.origin).slice(0,12),
      ...drafts[row.key],
    })),
  };
}

export function readRepairPlan(text:string, scope:PlanScope, queue:readonly ActionItem[]):PlanImport {
  if (new TextEncoder().encode(text).byteLength>maxPlanBytes) return {state:"invalid"};
  let file:unknown;
  try {file=JSON.parse(text);} catch {return {state:"invalid"};}
  if (!record(file) || (file.version!==1&&file.version!==2) || !Array.isArray(file.tasks) || file.tasks.length>maxTasks) return {state:"invalid"};
  if (file.auditMeasuredAt!==scope.measuredAt || file.ruleVersion!==scope.ruleVersion ||
    (file.version===2&&(file.auditId!==scope.auditId||file.origin!==scope.origin))) return {state:"different_audit"};
  const allowed=new Map(queue.map(row=>[row.key,row]));
  const drafts:Record<string,ActionDraft>={};
  let skipped=0;
  for(const task of file.tasks) {
    if (!record(task)) {skipped++;continue;}
    const draft=cleanDraft(task);
    if (!draft) {skipped++;continue;}
    let key:string|null=null;
    if (file.version===2) {
      if (typeof task.key==="string"&&allowed.has(task.key)) key=task.key;
    } else {
      // v1 lacks a report ID. Accept only an unambiguous finding with verified same-site URLs.
      const urls=task.verificationUrls;
      if (Array.isArray(urls)&&urls.length>0&&urls.length<=200&&urls.every(url=>typeof url==="string")) {
        const normalized=actionRescanUrls(urls,scope.origin);
        const candidates=queue.filter(row=>row.check.ruleId===task.finding&&row.check.source===task.source&&row.check.status===task.evidenceStatus)
          .filter(row=>normalized.length===urls.length&&normalized.every(url=>actionRescanUrls(row.urls,scope.origin).includes(url)));
        if (candidates.length===1) key=candidates[0].key;
      }
    }
    if (key===null||Object.hasOwn(drafts,key)) {skipped++;continue;}
    drafts[key]=draft;
  }
  return {state:"ready",drafts,skipped};
}
