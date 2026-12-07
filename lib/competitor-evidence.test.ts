import { describe, expect, it } from "vitest";
import { aiCitationSourceEvidence, organicCompetitorEvidence } from "./competitor-evidence";
import type { Audit, RankRecord } from "./types";
import type { AuditV2Report } from "./audit-v2";

const date="2026-12-06T14:00:00Z";
const result=(url:string,position:number,domain="untrusted.invalid")=>({url,position,domain,title:""});
const rank=(phrase:string, results:RankRecord["results"],part:Partial<RankRecord>={}):RankRecord=>({
  phrase,results,position:null,checkedAt:date,searched:results.length,url:null,...part,
});
const audit=(data:Partial<Audit>={}):Audit=>({
  id:"test",url:"https://example.test/",status:"completed",createdAt:date,
  config:{url:"https://example.test/",keywords:["audit","speed","a third search"]},
  pages:[],findings:[],scores:[],events:[],...data,
} as Audit);
const row=(phrase:string, data:Record<string,unknown>={})=>({
  phrase,engine:"Google AI Mode",provider:"SerpApi",market:"US",language:"en",device:"Desktop",
  checkedAt:date,state:"citations_observed",citations:2,siteCitations:0,
  sourceLinks:["https://publisher.example/docs","https://another.example/articles"],...data,
});
const aiAudit=(aiQueries:ReturnType<typeof row>[])=>audit({
  auditV2:{visibility:{aiQueries}} as unknown as AuditV2Report,
});

describe("competitor evidence",()=>{
  it("uses best ranked URL per domain per configured query, not an untrusted hostname field",()=>{
    const measured=organicCompetitorEvidence(audit({rankings:[
      rank("audit",[result("https://docs.example.test",1),result("https://www.rival.example/a",4),result("https://rival.example/b",2),
        result("https://10.0.0.2/a",3),result("javascript:alert(1)",1),result("https://secret:hello@rival.example/",1)],{provider:"dataforseo"}),
      rank("speed",[result("https://rival.example/speed",3)],{provider:"serpapi"}),
      rank("a third search",[result("https://example.test.invalid/",4)],{context:{queryDisplayed:"different query",googleDomain:"google.com",requestedLocation:"US"}}),
      rank("not configured",[result("https://skip.example/",1)]),
    ]}));
    expect(measured.measuredQueries).toBe(2);
    expect(measured.rivals).toHaveLength(1);
    expect(measured.rivals[0]).toMatchObject({domain:"rival.example",appearances:2,positions:[2,3],
      evidence:[{phrase:"audit",url:"https://rival.example/b",provider:"DataForSEO"},{phrase:"speed",url:"https://rival.example/speed",provider:"SerpApi"}]});
  });

  it("recognizes a gap only when all citation evidence verifies own-domain absence",()=>{
    const evidence=aiCitationSourceEvidence(aiAudit([
      row("audit"),
      row("own included",{siteCitations:1,sourceLinks:["https://www.example.test/cited","https://publisher.example/report"]}),
      row("partial",{state:"data_incomplete",citations:6,sourceLinks:["https://publisher.example/partial"]}),
      row("inconsistent",{siteCitations:1,sourceLinks:["https://publisher.example/only","https://another.example/only"]}),
      row("not measured",{state:"provider_unavailable",sourceLinks:["https://ignore.example/"]}),
    ]));
    expect(evidence).toMatchObject({withSourceLinks:4,comparableAnswers:2});
    const publisher=evidence.sources.find(item=>item.domain==="publisher.example");
    expect(publisher).toMatchObject({answers:4,gapAnswers:1,evidence:[{gap:true},{gap:false},{gap:false},{gap:false}]});
    expect(evidence.sources.some(item=>item.domain==="example.test" || item.domain==="ignore.example")).toBe(false);
  });

  it("keeps snapshot contexts separate and refuses partial or unsafe evidence as absence proof",()=>{
    const evidence=aiCitationSourceEvidence(aiAudit([
      row("audit tools",{sourceLinks:["https://old.example/"]}),
      row("audit  tools",{checkedAt:"2026-12-07T14:00:00Z",sourceLinks:["https://latest.example/a","https://latest.example/a#fragment"]}),
      row("AUDIT TOOLS",{market:"DE",citations:1,sourceLinks:["https://latest.example.de/"]}),
      row("another",{citations:2,sourceLinks:["https://latest.example/b","http://127.0.0.1/private"]}),
      row("missing",{sourceLinks:undefined}),
    ]));
    expect(evidence).toMatchObject({withSourceLinks:3,comparableAnswers:1});
    expect(evidence.sources).toMatchObject([{domain:"latest.example.de",answers:1,gapAnswers:1},{domain:"latest.example",answers:2,gapAnswers:0}]);
  });

  it("counts official API topic gaps per exact engine and locale, not named-domain or legacy unknown-scope results",()=>{
    const topic={queryKind:"user_topic",citations:1,sourceLinks:["https://publisher.example/topic"]};
    const observed=aiCitationSourceEvidence(aiAudit([
      row("site audit",{...topic,engine:"OpenAI API web search"}),
      row("site  audit",{...topic,engine:"OpenAI API web search",checkedAt:"2026-12-07T14:00:00Z"}),
      row("site audit",{...topic,engine:"Gemini API web search"}),
      row("site audit",{...topic,engine:"Gemini API web search",market:"DE",language:"de"}),
      row("site audit",{...topic,engine:"Claude API web search",state:"data_incomplete",citations:7}),
      row("site audit",{...topic,engine:"Claude API web search",market:"FR",language:"fr"}),
      row("Explain Example.test",{...topic,engine:"Claude API web search",queryKind:"named_domain"}),
      row("Explain https://example.test/about",{...topic,engine:"Google AI Mode"}),
      row("older direct sample",{...topic,engine:"OpenAI API web search",queryKind:undefined}),
      row("unverified engine",{...topic,engine:"ChatGPT consumer search"}),
    ]));
    expect(observed).toMatchObject({withSourceLinks:8,comparableAnswers:4});
    expect(observed.sources[0]).toMatchObject({domain:"publisher.example",answers:8,gapAnswers:4});
    expect(observed.sources[0].evidence.map(item=>item.engine)).toContain("Claude API web search");
    expect(observed.sources[0].evidence.map(item=>item.reason)).toContain("incomplete");
  });

  it("keeps named-domain and unknown-context API evidence as sources, never negative measurements",()=>{
    const observed=aiCitationSourceEvidence(aiAudit([
      row("About the company",{engine:"OpenAI API web search",queryKind:"named_domain",citations:1,sourceLinks:["https://named.example/"]}),
      row("A public query",{engine:"Claude API web search",queryKind:undefined,citations:1,sourceLinks:["https://unknown.example/"]}),
      row("A public query",{engine:"Gemini API web search",queryKind:"user_topic",language:"",citations:1,sourceLinks:["https://unlocalized.example/"]}),
    ]));
    expect(observed.comparableAnswers).toBe(0);
    expect(observed.sources.flatMap(source=>source.evidence.map(item=>item.reason))).toEqual(["named_domain","unknown_scope","unknown_scope"]);
  });
});
