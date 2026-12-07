import type { Backlink } from "./backlink-intelligence";

export const backlinkReviewLimit = 20;
export type BacklinkReviewCandidate = { domain: string; links: number; examples: Backlink[] };
export type BacklinkReviewOrigin = { site: string; name: string; source?: string; date?: string; coverage?: string };

const optional = (value?: string) => value?.trim() || null;
const provenance = ({site,name,source,date,coverage}: BacklinkReviewOrigin) => ({
  site, file: name, source: optional(source), capturedOn: optional(date), coverage: optional(coverage),
});

export function backlinkOpportunityReview(project: BacklinkReviewOrigin, competitor: BacklinkReviewOrigin,
  candidates: BacklinkReviewCandidate[], selected: string[], confirmed: boolean) {
  const unique = new Set(selected);
  if (!confirmed || unique.size === 0 || unique.size > backlinkReviewLimit) return null;
  const rows = new Map(candidates.map(candidate => [candidate.domain,candidate]));
  const opportunities = [...unique].flatMap(domain => {
    const row = rows.get(domain);
    return row && row.examples.length ? [{domain, observed:row.links, evidence:row.examples.slice(0,3).map(({sourceUrl,targetUrl})=>({sourceUrl,targetUrl}))}] : [];
  });
  if (opportunities.length !== unique.size) return null;
  return {schema:"siteradar-backlink-review-v1",purpose:"manual_research_only",verifiedLive:false,
    outreachAuthorized:false, projection:"observed_only_in_imported_competitor_snapshot",
    project:provenance(project),competitor:provenance(competitor),opportunities};
}
