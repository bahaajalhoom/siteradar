import type { Audit, AuditPage } from "./types";

type PageAudit=Pick<Audit,"id"|"projectId"|"url"|"status"|"synthetic"|"createdAt"|"completedAt"|"config"|"pages">;
const profile=(audit:PageAudit)=>JSON.stringify([audit.config.country,audit.config.city??"",audit.config.language,audit.config.device]);
const at=(audit:PageAudit)=>Date.parse(audit.completedAt??audit.createdAt);
type DisplayValue=string|number|boolean;
type PageChange={kind:"status"|"indexability"|"canonical"|"title"|"description"|"h1"|"schema";url:string;before:DisplayValue;after:DisplayValue};

function sitePages(pages:readonly AuditPage[], origin:string) {
  const unique=new Map<string,AuditPage>();
  const conflicts=new Set<string>();
  for (const page of pages) {
    if (!URL.canParse(page.url)) continue;
    const url=new URL(page.url);
    if (url.origin!==origin||url.username||url.password) continue;
    url.hash="";
    if (unique.has(url.href)) conflicts.add(url.href);
    else unique.set(url.href,page);
  }
  for (const url of conflicts) unique.delete(url);
  return unique;
}
const canonical=(value:string, base:string)=>{
  if (!value||!URL.canParse(value,base)) return "";
  const url=new URL(value,base);
  if (!["http:","https:"].includes(url.protocol)||url.username||url.password) return "";
  url.hash="";
  return url.href;
};
const stable=(items:string[], sort=false)=>JSON.stringify(sort?[...new Set(items)].sort():items);

export function comparePageSnapshots(current:PageAudit, history:readonly PageAudit[]) {
  if(current.status!=="completed"||current.synthetic||!current.projectId||!URL.canParse(current.url)||!Number.isFinite(at(current))) return null;
  const previous=history.filter(audit=>audit.id!==current.id&&audit.projectId===current.projectId&&audit.url===current.url&&audit.status==="completed"
    && !audit.synthetic&&profile(audit)===profile(current)&&at(audit)<at(current)).sort((a,b)=>at(b)-at(a))[0];
  if (!previous) return null;
  const origin=new URL(current.url).origin;
  const before=sitePages(previous.pages,origin), after=sitePages(current.pages,origin);
  const changes:PageChange[]=[];
  let measured=0, statusOnly=0, newOnly=0;
  const record=(kind:PageChange["kind"],url:string,b:DisplayValue,a:DisplayValue)=>{
    if(a!==b) changes.push({kind,url,before:b,after:a});
  };
  for(const [url, page] of after) {
    const old=before.get(url);
    if (!old) {newOnly++;continue;}
    if (!Number.isInteger(page.status)||!Number.isInteger(old.status)||page.status<100||old.status<100||page.status>599||old.status>599) continue;
    measured++;
    record("status",url,old.status,page.status);
    // Do not compare metadata from an error page or a different rendering path.
    if (page.status<200||page.status>=300||old.status<200||old.status>=300||typeof page.rendered!=="boolean"||page.rendered!==old.rendered) {statusOnly++;continue;}
    record("indexability",url,old.indexable,page.indexable);
    record("canonical",url,canonical(old.canonical,url),canonical(page.canonical,url));
    record("title",url,old.title,page.title);
    record("description",url,old.description,page.description);
    record("h1",url,stable(old.h1),stable(page.h1));
    record("schema",url,stable(old.schema,true),stable(page.schema,true));
  }
  const rank:Record<PageChange["kind"],number>={status:0,indexability:1,canonical:2,title:3,description:4,h1:5,schema:6};
  changes.sort((a,b)=>rank[a.kind]-rank[b.kind]||a.url.localeCompare(b.url));
  return {previousAt:previous.completedAt??previous.createdAt,currentAt:current.completedAt??current.createdAt, measured,statusOnly,
    newOnly, previousOnly:[...before.keys()].filter(url=>!after.has(url)).length, changes};
}

export type ReturnPageComparison = ReturnType<typeof comparePageSnapshots>;
