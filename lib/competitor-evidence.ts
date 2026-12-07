import type { Audit } from "./types";
import type { AuditV2Report } from "./audit-v2";
import { configuredKeywordSnapshots } from "./search-insights";
import { normalizeAiVisibilityDomain } from "./ai-visibility-insights";

const queryKey = (phrase:string) => phrase.normalize("NFKC").trim().replace(/\s+/gu," ").toLowerCase();
function evidenceUrl(value:unknown) {
  if (typeof value!=="string" || value.length>2048 || !URL.canParse(value)) return null;
  const url=new URL(value);
  const domain=normalizeAiVisibilityDomain(url.hostname);
  if (!domain || !["http:","https:"].includes(url.protocol) || url.username || url.password) return null;
  url.hash="";
  return {url:url.href,domain};
}
const isOwn = (host:string, site:string) => host===site || host.endsWith("." + site);
type OrganicAppearance = {phrase:string; position:number; url:string; provider:"SerpApi"|"DataForSEO"|"Saved search result"; checkedAt:string; searched:number; market?:string; requestedMarket?:string; googleDomain?:string; partial:boolean};
type OrganicRival = {domain:string; appearances:number; positions:number[]; evidence:OrganicAppearance[]};
type AiAppearance = {phrase:string; engine:string; provider:string; market:string; language:string; device:string;
  url:string; gap:boolean; reason:"named_domain"|"incomplete"|"unknown_scope"|"own_cited"|"gap"};
type AiSource = {domain:string; answers:number; gapAnswers:number; evidence:AiAppearance[]};
type Query = NonNullable<AuditV2Report["visibility"]["aiQueries"]>[number];
const googleEngines = new Set(["Google AI Overview","Google AI Mode"]);
const directEngines = new Set(["OpenAI API web search","Claude API web search","Gemini API web search","Perplexity Sonar API web search","Grok API web search"]);
const namesDomain = (phrase:string,host:string) =>
  queryKey(phrase).split(/[^a-z0-9.-]+/gu).some(part=>isOwn(part.replace(/\.+$/u,""),host));

export function organicCompetitorEvidence(audit:Audit) {
  const host=evidenceUrl(audit.url)?.domain;
  const rivals=new Map<string,OrganicRival>();
  let measuredQueries=0;
  if (!host) return {measuredQueries,rivals:[]};
  for (const rank of configuredKeywordSnapshots(audit).values()) {
    if (rank.error || !Number.isFinite(Date.parse(rank.checkedAt)) ||
        (rank.context?.queryDisplayed && queryKey(rank.context.queryDisplayed)!==queryKey(rank.phrase))) continue;
    const bestByDomain=new Map<string,OrganicAppearance>();
    let anyValid=false;
    for (const result of rank.results) {
      const link=evidenceUrl(result.url);
      if (!link || !Number.isSafeInteger(result.position) || result.position<1) continue;
      anyValid=true;
      if (isOwn(link.domain,host)) continue;
      const saved=bestByDomain.get(link.domain);
      if (!saved || result.position<saved.position) bestByDomain.set(link.domain,{
        phrase:rank.phrase, position:result.position, url:link.url,
        provider:rank.provider==="dataforseo"?"DataForSEO":rank.provider==="serpapi"?"SerpApi":"Saved search result",
        checkedAt:rank.checkedAt, searched:rank.results.length, partial:!!rank.coverageNote,
        market:rank.context?.locationUsed, requestedMarket:rank.context?.requestedLocation, googleDomain:rank.context?.googleDomain,
      });
    }
    if (anyValid) measuredQueries++;
    for (const [domain,evidence] of bestByDomain) {
      const rival=rivals.get(domain) ?? {domain,appearances:0,positions:[],evidence:[]};
      rival.appearances++;
      rival.positions.push(evidence.position);
      if (rival.evidence.length<4) rival.evidence.push(evidence);
      rivals.set(domain,rival);
    }
  }
  return {measuredQueries,rivals:[...rivals.values()].sort((a,b)=>b.appearances-a.appearances || a.domain.localeCompare(b.domain)).slice(0,20)};
}

export function aiCitationSourceEvidence(audit:Audit) {
  const host=evidenceUrl(audit.url)?.domain;
  const sources=new Map<string,AiSource>();
  let withSourceLinks=0, comparableAnswers=0;
  if (!host || audit.synthetic || audit.status!=="completed") return {withSourceLinks,comparableAnswers,sources:[]};
  const queries=new Map<string,Query>();
  for (const row of (audit.auditV2?.visibility.aiQueries ?? []) as Query[]) {
    if ((!googleEngines.has(row.engine) && !directEngines.has(row.engine)) || !row.phrase?.trim() ||
        !Number.isFinite(Date.parse(row.checkedAt))) continue;
    const key=JSON.stringify([queryKey(row.phrase),row.engine,row.market,row.language,row.device]);
    const saved=queries.get(key);
    if (!saved || Date.parse(row.checkedAt)>Date.parse(saved.checkedAt)) queries.set(key,row);
  }
  for (const row of queries.values()) {
    if (!["citations_observed","cited","not_cited_in_this_answer","data_incomplete","citations_unavailable"].includes(row.state) ||
        !Array.isArray(row.sourceLinks) || !row.sourceLinks.length) continue;
    const links=new Map<string,{url:string;domain:string}>();
    for (const value of row.sourceLinks.slice(0,100)) {
      const safe=evidenceUrl(value);
      if (safe) links.set(safe.url,safe);
    }
    if (!links.size) continue;
    withSourceLinks++;
    const ownLinks=[...links.values()].filter(link=>isOwn(link.domain,host)).length;
    const complete=["citations_observed","cited","not_cited_in_this_answer"].includes(row.state) &&
      links.size===row.citations && links.size===row.sourceLinks.length &&
      Number.isInteger(row.siteCitations) && ownLinks===row.siteCitations;
    const namedDomain=row.queryKind==="named_domain" || namesDomain(row.phrase,host);
    const knownScope=!namedDomain && [row.market,row.language,row.device].every(value=>typeof value==="string" && !!value.trim()) &&
      (googleEngines.has(row.engine) || row.queryKind==="user_topic");
    const comparable=complete && knownScope;
    if (comparable) comparableAnswers++;
    const gap=comparable && ownLinks===0;
    const reason:AiAppearance["reason"] = namedDomain ? "named_domain" : !complete ? "incomplete" :
      !knownScope ? "unknown_scope" : gap ? "gap" : "own_cited";
    const domains=new Set<string>();
    for (const {domain,url} of links.values()) {
      if (isOwn(domain,host) || domains.has(domain)) continue;
      domains.add(domain);
      const source=sources.get(domain) ?? {domain,answers:0,gapAnswers:0,evidence:[]};
      source.answers++;
      if (gap) source.gapAnswers++;
      if (source.evidence.length<4) source.evidence.push({phrase:row.phrase,engine:row.engine,provider:row.provider,market:row.market,
        language:row.language,device:row.device,url,gap,reason});
      sources.set(domain,source);
    }
  }
  return {withSourceLinks,comparableAnswers,sources:[...sources.values()].sort((a,b)=>b.gapAnswers-a.gapAnswers || b.answers-a.answers || a.domain.localeCompare(b.domain)).slice(0,20)};
}
