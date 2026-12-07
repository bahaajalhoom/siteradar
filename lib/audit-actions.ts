import type { AuditV2Check, AuditV2Report } from "./audit-v2";
import { maxImportedUrls, normalizeScanUrl } from "./crawl-scope";

export type ActionPriority = "critical" | "high" | "medium" | "low" | "review";
export type ActionItem = { key:string; check:AuditV2Check; urls:string[]; priority:ActionPriority; reach:number|null };
export const actionStages = ["planned", "in_progress", "ready_to_verify", "dismissed"] as const;
export type ActionStage = (typeof actionStages)[number];
export type ActionDraft = { assignee:string; due:string; stage:ActionStage };
const order: Record<ActionPriority,number> = {critical:0,high:1,medium:2,low:3,review:4};
const finding = (check:AuditV2Check) => check.status === "observed" || check.status === "needs_review";
const id = (c:AuditV2Check) => JSON.stringify([c.ruleId,c.ruleVersion,c.category,c.scope,c.dedupeKey,c.source,c.status]);

export function buildActionQueue(checks:readonly AuditV2Check[]):ActionItem[] {
  const groups=new Map<string,{check:AuditV2Check;urls:Set<string>;eligible:Set<string>}>();
  for(const check of checks) {
    if(!finding(check) || check.severity === "notice") continue;
    const key=id(check);
    const entry=groups.get(key) ?? {check,urls:new Set<string>(),eligible:new Set<string>()};
    if(check.confidence>entry.check.confidence) entry.check=check;
    check.affectedUrls.forEach(url=>entry.urls.add(url));
    check.eligibleUrls.forEach(url=>entry.eligible.add(url));
    groups.set(key,entry);
  }
  return Array.from(groups,([key,{check,urls,eligible}])=>{
    const reach=eligible.size ? [...urls].filter(url=>eligible.has(url)).length/eligible.size : null;
    const confident=Number.isFinite(check.confidence) && check.confidence>=.6 && check.status==="observed";
    const priority:ActionPriority = !confident ? "review"
      : check.severity==="critical" && check.confidence>=.8 && (check.impact==="indexing" || check.scope==="site") ? "critical"
      : check.severity==="high" || check.severity==="critical" || (check.severity==="medium" && (reach ?? 0)>=.5 && check.impact==="indexing") ? "high"
      : check.severity==="medium" ? "medium" : "low";
    return {key,check,urls:[...urls].sort(),priority,reach};
  }).sort((a,b)=>order[a.priority]-order[b.priority]
    || (b.reach??-1)-(a.reach??-1) || b.urls.length-a.urls.length || a.key.localeCompare(b.key));
}

export function actionRescanUrls(urls:readonly string[], origin:string) {
  return [...new Set(urls.flatMap(value=>{
    if(!/^https:\/\//i.test(value)||/[,\r\n]/.test(value)||value.includes("[redacted")) return [];
    const url=normalizeScanUrl(value,origin);
    return url ? [url] : [];
  }))];
}
export const actionRescanLimit=maxImportedUrls;

type Observation = "pass" | "issue" | "unclear";
type Matched = { label:string; rule:string; url:string; state:Observation };
const sound = (check:AuditV2Check) => check.scope==="url" && check.severity!=="notice"
  && check.category!=="performance" && check.confidence>=.8 && !!check.source;

function observations(report:AuditV2Report) {
  const sample=new Set(report.scoringInputs?.sampleUrls ?? []);
  const map=new Map<string,Matched>();
  for(const check of report.checks) {
    if(!sound(check) || !["passed","observed"].includes(check.status)) continue;
    const urls=check.status==="passed" ? check.eligibleUrls : check.affectedUrls.filter(url=>check.eligibleUrls.includes(url));
    for(const url of urls) {
      if(!sample.has(url)) continue;
      const key=JSON.stringify([check.category,check.ruleId,check.ruleVersion,check.source,url]);
      const state=check.status==="passed" ? "pass" : "issue";
      const seen=map.get(key);
      map.set(key,{label:check.title,rule:check.ruleId,url,state:seen && seen.state!==state ? "unclear" : state});
    }
  }
  return map;
}

export function compareActionEvidence(current:AuditV2Report, previous?:AuditV2Report) {
  if(!previous || !current.crawl.startUrl || current.crawl.startUrl!==previous.crawl.startUrl) return { state:"no_baseline" } as const;
  if(current.ruleVersion!==previous.ruleVersion) return { state:"incompatible_rules" } as const;
  const before=observations(previous), after=observations(current);
  const newIssues:Matched[]=[], passedAgain:Matched[]=[];
  let comparable=0;
  for(const [key, item] of after) {
    const old=before.get(key);
    if(!old || old.state==="unclear" || item.state==="unclear") continue;
    comparable++;
    if(old.state==="pass" && item.state==="issue") newIssues.push(item);
    if(old.state==="issue" && item.state==="pass") passedAgain.push(item);
  }
  return {state:"compared",comparable,newIssues,passedAgain} as const;
}
