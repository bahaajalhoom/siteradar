import { normalizeAiVisibilityDomain } from "./ai-visibility-insights";
import type { AuditV2Report } from "./audit-v2";
import type { Audit } from "./types";

const buckets = [
  { id:"seo", title:"SEO", categories:["technical","on_page","content","performance"] },
  { id:"geo", title:"GEO", categories:["geo"] },
  { id:"aio", title:"AIO", categories:["aio"] },
  { id:"aeo", title:"AEO", categories:["aeo"] },
] as const;

export function visibilityAuditId(value: string | null) {
  return value && /^[a-z0-9-]{1,80}$/i.test(value) ? value : null;
}
export function auditDomain(url: string) {
  try {
    const parsed=new URL(url);
    if(!["http:","https:"].includes(parsed.protocol)||parsed.username||parsed.password) return null;
    return normalizeAiVisibilityDomain(parsed.hostname);
  } catch { return null; }
}

export function isVisibilityReadyAudit(value: unknown): value is Audit & {auditV2:AuditV2Report} {
  if (!value || typeof value !== "object") return false;
  const audit=value as Audit;
  return typeof audit.id==="string" && !!visibilityAuditId(audit.id) && !audit.synthetic &&
    audit.status==="completed" && typeof audit.url==="string" && !!auditDomain(audit.url) &&
    audit.auditV2?.auditVersion==="2" && audit.auditV2.mode!=="shadow" &&
    Array.isArray(audit.auditV2.categories) && audit.auditV2.categories.length>0;
}

export function organizeVisibilityReadiness(report: AuditV2Report) {
  return buckets.map(group=>({
    id: group.id,title: group.title,rows:group.categories.map(category=>({
      category, entry:report.categories.find(row=>row?.category===category)??null,
    }))
  }));
}

export function savedOverviewEvidence(report: AuditV2Report) {
  return (report.visibility?.aiQueries??[]).filter(row=>row?.engine==="Google AI Overview").slice(0,20);
}
