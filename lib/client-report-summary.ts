import type { Audit, Category, Severity } from "./types";

const categories:readonly Category[]=["SEO","GEO readiness","AEO","AIO","Performance","Accessibility","Technical"];
const severities:readonly Severity[]=["Critical","High","Medium","Low"];
const score=(value:unknown)=>typeof value==="number" && Number.isFinite(value) && value>=0 && value<=100 ? value : null;

/** A projection of existing audit results containing no free-text audit fields. */
export function buildClientReportSummary(audit:Pick<Audit,"score"|"scores"|"findings"|"pages">) {
  return {
    checkedPages:audit.pages.length,
    overall:score(audit.score),
    scores:categories.flatMap(category=>{
      const matches=audit.scores.filter(row=>row.category===category);
      return matches.length===1 ? [{category,value:score(matches[0].value)}] : [];
    }),
    findingCounts:severities.map(severity=>{
      const findings=audit.findings.filter(row=>row.severity===severity);
      return {severity,observed:findings.filter(row=>row.kind==="Observed").length,
        review:findings.filter(row=>row.kind==="Needs review").length};
    }),
  };
}
