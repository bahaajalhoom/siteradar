import { planContentBatch, type BatchResult } from "./content-batch-plan";

export const batchFileLimit = 256 * 1024;
type Group = Extract<BatchResult, {ok:true}>["groups"][number];
export type BatchState = "active" | "paused" | "stopped";
export type PageOutcome = "reviewed" | "skipped";
type Outcome = {url:string; outcome:PageOutcome; on:string};
export type Campaign = {
  type:"siteradar-content-campaign-v1"; scope:string; maxPages:number; perWeek:number;
  weeks:Group[]; state:BatchState; outcomes:Outcome[];
};

const record = (v:unknown):v is Record<string,unknown> => typeof v==="object" && v!==null && !Array.isArray(v);
const day = (value:unknown): value is string => {
  if(typeof value!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date=new Date(value+"T00:00:00Z");
  return Number.isFinite(+date) && date.toISOString().slice(0,10)===value;
};
export const batchOrigin = (website:string) => {
  if(!URL.canParse(website.trim())) return null;
  const url=new URL(website.trim());
  return url.protocol==="https:"&&!url.username&&!url.password&&!url.hash ? url.origin : null;
};

export function openCampaign(scope:string, maxPages:number, perWeek:number, weeks:Group[]):Campaign {
  return {type:"siteradar-content-campaign-v1",scope,maxPages,perWeek,weeks,state:"active",outcomes:[]};
}

export function readCampaign(text:string, website:string):{ok:true;campaign:Campaign}|{ok:false;reason:"invalid"|"scope"} {
  if(text.length>batchFileLimit) return {ok:false,reason:"invalid"};
  let raw:unknown;
  try { raw=JSON.parse(text); } catch { return {ok:false,reason:"invalid"}; }
  const invalid={ok:false,reason:"invalid"} as const;
  if(!record(raw) || (raw.type!=="siteradar-content-campaign-v1"&&raw.type!=="manual-content-update-plan") ||
    typeof raw.scope!=="string" || batchOrigin(raw.scope)!==raw.scope ||
    typeof raw.perWeek!=="number" || typeof raw.maxPages!=="number" ||
    !Array.isArray(raw.weeks) || !raw.weeks.length || raw.weeks.length>100) return invalid;
  if(batchOrigin(website)!==raw.scope) return {ok:false,reason:"scope"};
  const weeks:Group[]=[];
  const urls:string[]=[];
  for(const week of raw.weeks) {
    if(!record(week)||!day(week.on)||!Array.isArray(week.urls)||!week.urls.length||week.urls.length>20) return invalid;
    const pageUrls:string[]=[];
    for(const url of week.urls) {
      if(typeof url!=="string" || url.length>2048 || urls.length>=100) return invalid;
      pageUrls.push(url);
      urls.push(url);
    }
    weeks.push({on:week.on,urls:pageUrls});
  }
  const checked=planContentBatch(raw.scope,urls.join("\n"),weeks[0].on,raw.perWeek,raw.maxPages);
  if(!checked.ok || checked.total!==urls.length || JSON.stringify(checked.groups)!==JSON.stringify(weeks)) return invalid;
  const campaign=openCampaign(raw.scope,raw.maxPages,raw.perWeek,weeks);
  if(raw.type==="manual-content-update-plan")
    return raw.total===checked.total ? {ok:true,campaign}:invalid;
  if(raw.state!=="active"&&raw.state!=="paused"&&raw.state!=="stopped") return invalid;
  if(!Array.isArray(raw.outcomes)||raw.outcomes.length>urls.length) return invalid;
  const remaining=new Set(urls);
  for(const outcome of raw.outcomes) {
    if(!record(outcome)||typeof outcome.url!=="string"||!remaining.delete(outcome.url)||
      (outcome.outcome!=="reviewed"&&outcome.outcome!=="skipped")||!day(outcome.on)) return invalid;
    campaign.outcomes.push({url:outcome.url,outcome:outcome.outcome,on:outcome.on});
  }
  return {ok:true,campaign:{...campaign,state:raw.state}};
}

export function changeCampaignState(campaign:Campaign, next:BatchState):Campaign {
  return campaign.state==="stopped"?campaign:{...campaign,state:next};
}

export function recordOutcome(campaign:Campaign,url:string,outcome:PageOutcome|"pending",on:string):Campaign {
  if(campaign.state!=="active"||!day(on)||!campaign.weeks.some(week=>week.urls.includes(url))) return campaign;
  const outcomes=campaign.outcomes.filter(item=>item.url!==url);
  if(outcome!=="pending") outcomes.push({url,outcome,on});
  return {...campaign,outcomes};
}
