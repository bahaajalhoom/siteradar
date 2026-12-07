import { configuredKeywordSnapshots, keywordSerpHistory } from "./search-insights";
import { keywordIdentity } from "./keyword-research";
import type { Audit } from "./types";

export type SearchWindow={startDate:string;endDate:string};
export type PairedRow={keys?:string[];clicks:number;impressions:number;position:number|null};
export type PairContext={property:string;origin:string;projectUrl?:string;days:{current:SearchWindow;previous:SearchWindow};checkedAt:string;rowLimit:number};
type PairValue={clicks:number;impressions:number;position:number|null};
type Pair={query:string;url:string;current?:PairValue;previous?:PairValue};
const day=86_400_000;
function date(v:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(v)) return NaN;
  const n=Date.parse(v+"T00:00:00Z");
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===v?n:NaN;
}
export function validWindows({current,previous}:PairContext["days"]) {
  const c=date(current.startDate), d=date(current.endDate), a=date(previous.startDate), b=date(previous.endDate);
  return [a,b,c,d].every(Number.isFinite) && a<=b && c<=d && b+day===c && b-a===d-c;
}
function safeWeb(value:string) {
  if(!URL.canParse(value)) return null;
  const url=new URL(value);
  if(!["http:","https:"].includes(url.protocol)||url.username||url.password) return null;
  url.hash="";
  return url;
}
export function propertyCoversPage(property:string, value:string) {
  const page=safeWeb(value);
  if(!page) return false;
  if(property.startsWith("sc-domain:")) {
    const host=property.slice(10).toLowerCase();
    return !!host && (page.hostname===host || page.hostname.endsWith("."+host));
  }
  const prefix=safeWeb(property);
  return !!prefix&&prefix.origin===page.origin&&page.href.startsWith(prefix.href);
}
const validCount=(n:number)=>Number.isSafeInteger(n)&&n>=0;

export function pairedSearchOpportunities(ctx:PairContext, now:readonly PairedRow[], earlier:readonly PairedRow[], brandTerms:string[]) {
  if(!validWindows(ctx.days)||!propertyCoversPage(ctx.property,ctx.projectUrl??ctx.origin)) return null;
  const pairs=new Map<string,Pair>();
  const invalid=new Set<string>();
  let excluded=0;
  for(const [period,rows] of [["current",now],["previous",earlier]] as const) {
    for(const row of rows.slice(0,ctx.rowLimit)) {
      const phrase=row.keys?.[0], value=row.keys?.[1];
      const url=typeof value==="string"?safeWeb(value):null;
      if(typeof phrase!=="string"||!phrase.trim()||phrase.length>350||!url||url.origin!==ctx.origin||
        !propertyCoversPage(ctx.property,url.href)||!validCount(row.clicks)||!validCount(row.impressions)||row.clicks>row.impressions) {
        excluded++;continue;
      }
      const key=JSON.stringify([keywordIdentity(phrase),url.href]);
      const old=pairs.get(key)??{query:phrase,url:url.href};
      // Do not sum duplicate, conflicting rows that may be repeated by an import/export.
      if(old[period]) {invalid.add(key);excluded++;continue;}
      old[period]={clicks:row.clicks,impressions:row.impressions,position:row.position!==null&&Number.isFinite(row.position)&&row.position>0?row.position:null};
      pairs.set(key,old);
    }
  }
  const terms=brandTerms.map(keywordIdentity).filter(Boolean);
  const brandOf=(query:string)=>terms.length?(terms.some(term=>query.includes(term))?"matches":"no_match"):"unknown";
  const grouped=new Map<string,Pair[]>();
  const refresh=[];
  let comparable=0;
  for(const [key,pair] of pairs) {
    if(invalid.has(key)) continue;
    const query=keywordIdentity(pair.query);
    const rows=grouped.get(query)??[];rows.push(pair);grouped.set(query,rows);
    if(pair.current&&pair.previous) {
      comparable++;
      const prior=pair.previous, curr=pair.current;
      if(prior.clicks-curr.clicks>=3) {
        const signals:("impressions"|"ctr"|"position")[]=[];
        if(curr.impressions<prior.impressions) signals.push("impressions" as const);
        if(curr.impressions&&prior.impressions&&curr.clicks/curr.impressions<prior.clicks/prior.impressions) signals.push("ctr" as const);
        if(curr.position!==null&&prior.position!==null&&curr.position>prior.position) signals.push("position" as const);
        refresh.push({query:pair.query,url:pair.url,lost:prior.clicks-curr.clicks,prior,curr,signals,brand:brandOf(query)});
      }
    }
  }
  const queries=[...grouped.entries()].flatMap(([query,rows])=>{
    const pages=rows.filter(p=>p.current&&p.current.impressions>0).sort((a,b)=>b.current!.clicks-a.current!.clicks||b.current!.impressions-a.current!.impressions);
    if(!pages.length) return [];
    const top=Math.max(...pages.map(page=>page.current!.impressions));
    const meaningful=pages.filter(p=>p.current!.impressions>=10 && p.current!.impressions>=top*.2);
    return [{query:pages[0].query,brand:brandOf(query),
      pages,overlap:meaningful.length>=2?meaningful.length:0}];
  }).sort((a,b)=>Number(b.overlap>0)-Number(a.overlap>0)||b.pages[0].current!.clicks-a.pages[0].current!.clicks);
  return {queries,refresh:refresh.sort((a,b)=>b.lost-a.lost),comparable,excluded,
    currentRows:Math.min(now.length,ctx.rowLimit),previousRows:Math.min(earlier.length,ctx.rowLimit)};
}

export function savedKeywordMap(audit:Audit, history:Audit[]) {
  if(audit.synthetic||audit.status!=="completed"||!URL.canParse(audit.url)) return [];
  const site=new URL(audit.url).origin;
  const snapshots=configuredKeywordSnapshots(audit);
  const histories=new Map(keywordSerpHistory(audit,history).map(entry=>[entry.phrase,entry]));
  return [...new Set(audit.config.keywords)].slice(0,100).map(keyword=>{
    const rank=snapshots.get(keyword);
    const comparable=rank && !rank.error && Number.isFinite(Date.parse(rank.checkedAt)) && rank.context?.queryDisplayed
      ? keywordIdentity(rank.context.queryDisplayed)===keywordIdentity(keyword)
      : rank && !rank.error && Number.isFinite(Date.parse(rank.checkedAt));
    const candidates=new Map<string,{url:string;position:number}>();
    if(rank && comparable) for(const item of rank.results) {
      const url=safeWeb(item.url);
      if(!url||url.origin!==site||!Number.isInteger(item.position)||item.position<1) continue;
      const old=candidates.get(url.href);
      if(!old||item.position<old.position) candidates.set(url.href,{url:url.href,position:item.position});
    }
    const pages=[...candidates.values()].sort((a,b)=>a.position-b.position);
    const observedDepth=comparable && rank ? rank.results.length : 0;
    const status=!rank?"not_measured":rank.error?"failed":!comparable?"different_context":!observedDepth?"not_measured"
      :rank.coverageNote||observedDepth!==rank.searched?"partial":pages.length?"observed":"not_returned";
    return {keyword,pages,status,observedDepth,checkedAt:comparable?rank?.checkedAt:undefined,
      provider:comparable?(rank?.provider==="dataforseo"?"DataForSEO":rank?.provider==="serpapi"?"SerpApi":undefined):undefined,
      market:comparable?(rank?.context?.locationUsed??rank?.context?.requestedLocation??audit.config.country):undefined,
      switches:histories.get(keyword)?.switches??0};
  });
}
