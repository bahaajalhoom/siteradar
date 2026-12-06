import { describe, expect, it } from "vitest";
import { aiVisibilityPromptHistory, aiVisibilityToneStatus, analyzeAiVisibility, assessVisibilityFrequency, normalizeAiVisibilityObservation, normalizeAiVisibilityDomain, validateAiVisibilityToneReview } from "./ai-visibility-insights.ts";
import type { AiVisibilityObservation } from "./ai-visibility-insights.ts";

function observation(overrides: Partial<AiVisibilityObservation> = {}): AiVisibilityObservation {
  return {
    engine: "chatgpt", query: "How do I audit a website?", checkedAt: "2026-12-06T12:00:00Z",
    source: "manual", status: "observed", citations: [], ...overrides,
  };
}

describe("AI visibility observation", () => {
  it("normalizes valid evidence and rejects invalid records and private or unsafe links", () => {
    expect(normalizeAiVisibilityObservation(observation({
      checkedAt: "2026-12-06T14:00:00+02:00", country: "us", language: "EN-US",
      citations: [
        "https://siteradar.site/docs#proof", "https://siteradar.site/docs",
        "https://10.0.0.1/", "http://localhost:3000", "https://user:foo@siteradar.site", "javascript:alert(1)",
      ],
    }))).toMatchObject({
      checkedAt: "2026-12-06T12:00:00.000Z", country: "US", language: "en-us",
      citations: ["https://siteradar.site/docs"], status: "citations_unavailable",
    });
    expect(normalizeAiVisibilityObservation(observation({ checkedAt: "2026-02-30" }))).toBeNull();
    expect(normalizeAiVisibilityObservation({ ...observation(), engine: "toString" })).toBeNull();
    expect(normalizeAiVisibilityObservation({ ...observation(), citations: undefined })?.status).toBe("citations_unavailable");
    expect(normalizeAiVisibilityDomain("https://siteradar.site/path")).toBeNull();
  });

  it("doesn't use supposed answers or citations from unavailable requests", () => {
    const item = normalizeAiVisibilityObservation(observation({
      status: "provider_unavailable", answer: "SiteRadar", citations: ["https://siteradar.site"],
    }));
    expect(item?.answer).toBeUndefined();
    expect(item?.citations).toEqual([]);
  });
});

describe("AI visibility insights", () => {
  it("uses complete citation lists and available answer text as independent denominators", () => {
    const result = analyzeAiVisibility([
      observation({ answer: "Try SiteRadar or other tools.", citations: ["https://www.siteradar.site/"] }),
      observation({ checkedAt: "2026-12-07", answer: "Use https://siteradar.site or SiteRadarPro.", citations: ["https://competitor.test/"] }),
      observation({ checkedAt: "2026-12-08", status: "citations_unavailable", answer: "See siteradar.site/docs." }),
      observation({ checkedAt: "2026-12-09", status: "citations_unavailable", citations: ["https://siteradar.site/"] }),
      observation({ checkedAt: "2026-12-10", status: "answer_unavailable" }),
    ], { siteDomain: "siteradar.site", brandAliases: ["SiteRadar"], competitorDomains: ["competitor.test"] });
    expect(result.engines.find(row => row.engine === "chatgpt")).toEqual({
      engine: "chatgpt", total: 5, citationChecks: 2, cited: 1, partiallyCited: 1, citationRate: 0.5,
      mentionChecks: 3, mentioned: 1, mentionRate: 1 / 3,
    });
    expect(result.engines.find(row => row.engine === "claude")).toMatchObject({ citationRate: null, mentionRate: null });
    expect(result.citationGaps).toEqual([expect.objectContaining({
      checkedAt: "2026-12-07T00:00:00.000Z", competitors: [{ domain: "competitor.test", urls: ["https://competitor.test/"] }],
    })]);
  });

  it("deduplicates the same sample, preserves locale and time, and avoids host lookalikes", () => {
    const result = analyzeAiVisibility([
      observation({ query: "Audit   a website", status: "provider_unavailable", country: "us" }),
      observation({ query: "audit a website", source: "provider", country: "US", citations: ["https://siteradar.site.example.test/"] }),
      observation({ query: "audit a website", checkedAt: "2026-12-06T13:00:00Z", country: "US", citations: ["https://docs.siteradar.site/"] }),
      observation({ query: "audit a website", country: "gb", citations: ["https://www.siteradar.site/"] }),
    ], { siteDomain: "WWW.SITERADAR.SITE", competitorDomains: ["siteradar.site"] });
    expect(result.observations).toHaveLength(3);
    expect(result.engines[0]).toMatchObject({ citationChecks: 3, cited: 2, mentionRate: null });
    expect(result.citationGaps).toEqual([]);
  });

  it("matches exact Unicode aliases without treating longer names as mentions", () => {
    const result = analyzeAiVisibility([
      observation({ answer: "اقتراح: مُدقّق المواقع." }),
      observation({ checkedAt: "2026-12-07", answer: "مثال: فمُدقّق المواقعُمتاح" }),
      observation({ checkedAt: "2026-12-08", answer: "The literal name SiteRadar+." }),
    ], { siteDomain: "siteradar.site", brandAliases: ["مُدقّق المواقع", "SiteRadar+"] });
    expect(result.engines[0]).toMatchObject({ mentioned: 2, mentionChecks: 3 });
  });
});


describe("manual tone evidence", () => {
  it("accepts only an exact, explicit brand quote and preserves neutral separately", () => {
    const answer = "SiteRadar is listed. OtherApp has useful exports.";
    expect(validateAiVisibilityToneReview(answer, "negative", "SiteRadar has flaws.", ["SiteRadar"])).toBeNull();
    expect(validateAiVisibilityToneReview(answer, "positive", "OtherApp has useful exports.", ["SiteRadar"])).toBeNull();
    expect(validateAiVisibilityToneReview("See https://siteradar.site/", "neutral", "https://siteradar.site/", ["SiteRadar"])).toBeNull();
    expect(validateAiVisibilityToneReview(answer, "neutral", "SiteRadar is listed.", ["SiteRadar"])).toEqual({
      label: "neutral", quote: "SiteRadar is listed.", brandAlias: "SiteRadar",
    });
  });

  it("distinguishes missing answer, unconfigured alias, no mention and no review", () => {
    expect(aiVisibilityToneStatus(observation(), ["SiteRadar"]).state).toBe("answer_unavailable");
    expect(aiVisibilityToneStatus(observation({ answer: "SiteRadar" }), []).state).toBe("alias_needed");
    expect(aiVisibilityToneStatus(observation({ answer: "SiteRadarPro" }), ["SiteRadar"]).state).toBe("not_mentioned");
    expect(aiVisibilityToneStatus(observation({ answer: "SiteRadar." }), ["SiteRadar"]).state).toBe("not_reviewed");
  });

  it("revalidates stored evidence and never transfers the review to another alias", () => {
    const answer = "SiteRadar is fantastic. OtherApp is awful.";
    const normalized = normalizeAiVisibilityObservation(observation({
      answer, toneReview: { label: "positive", quote: "SiteRadar is fantastic.", brandAlias: "SiteRadar" },
    }))!;
    expect(aiVisibilityToneStatus(normalized, ["siteradar"]).state).toBe("reviewed");
    expect(aiVisibilityToneStatus(normalized, ["OtherApp"]).state).toBe("not_reviewed");
    expect(normalizeAiVisibilityObservation(observation({
      answer, toneReview: { label: "positive", quote: "SiteRadar is awesome.", brandAlias: "SiteRadar" },
    }))?.toneReview).toBeUndefined();
  });
});


describe("AI Prompt History", () => {
  it("groups repeated exact-engine and normalized prompts in a matching known locale", () => {
    const rows = [
      observation({ query: "Coffee   in Gaza", checkedAt: "2026-12-07T09:00:00Z", country:"PS",language:"ar",citations:["https://siteradar.site/"] }),
      observation({ query: "coffee in gaza", checkedAt: "2026-12-06T09:00:00Z", country:"PS",language:"ar",citations:["https://example.test/"] }),
      observation({ query: "coffee in gaza", checkedAt: "2026-12-08T09:00:00Z", country:"PS",language:"ar",status:"citations_unavailable" }),
      observation({ query: "Coffee in Gaza", checkedAt: "2026-12-09T09:00:00Z", country:"PS",language:"en" }),
      observation({ query: "Coffee in Gaza", checkedAt: "2026-12-09T09:00:00Z", country:"PS",language:"ar",engine:"gemini" }),
    ];
    const [item] = aiVisibilityPromptHistory(rows, "siteradar.site");
    expect(aiVisibilityPromptHistory(rows, "siteradar.site")).toHaveLength(1);
    expect(item.captures).toHaveLength(3);
    expect(item.newest.status).toBe("citations_unavailable");
    expect(item.comparison).toMatchObject({
      latest:{checkedAt:"2026-12-07T09:00:00Z",siteCited:true,count:1},
      earlier:{checkedAt:"2026-12-06T09:00:00Z",siteCited:false,count:1},
      added:["https://siteradar.site/"],removed:["https://example.test/"],
    });
  });

  it("does not guess similarities from an unknown locale or count timestamp duplicates", () => {
    const one = observation({ checkedAt:"2026-12-06T09:00:00Z" });
    const repeated = observation({ checkedAt:"2026-12-07T09:00:00Z" });
    expect(aiVisibilityPromptHistory([one,one], "siteradar.site")).toEqual([]);
    expect(aiVisibilityPromptHistory([one,repeated], "siteradar.site")).toMatchObject([{comparableLocale:false,comparison:null}]);
    const withLocale = {...one,country:"PS",language:"ar",status:"citations_unavailable"} as const;
    expect(aiVisibilityPromptHistory([withLocale,{...repeated,country:"PS",language:"ar"}], "siteradar.site"))
      .toMatchObject([{comparableLocale:true,comparison:null}]);
  });
});


describe("per-engine recognition verdict",()=>{
  function evidence(engine:AiVisibilityObservation["engine"], day:number,hour:number, found:boolean, answer:string, query="website audit tools"){
    return observation({engine, query, checkedAt:`2026-12-0${day}T1${hour}:00:00.000Z`, answer, citations:found?["https://siteradar.site/"]:["https://different.test/"]});
  }
  it("distinguishes all, some, none, two-day coverage and no measurement by signal",()=>{
    const rows=[
      evidence("chatgpt",5,0,true,"Try SiteRadar."),evidence("chatgpt",5,1,true,"Another result."),evidence("chatgpt",6,0,true,"Try SiteRadar."),
      evidence("gemini",5,1,false,"Other brands."),evidence("gemini",5,2,false,"Other brands."),evidence("gemini",6,0,false,"Other brands."),
      evidence("grok",5,0,false,"Other brands."),evidence("grok",5,1,false,"Other brands."),evidence("grok",5,2,false,"Other brands."),
    ];
    const ratings=assessVisibilityFrequency(rows,"siteradar.site",["SiteRadar"]);
    expect(ratings.find(x=>x.engine==="chatgpt")).toMatchObject({citations:{state:"always",hits:3,total:3,days:2},mentions:{state:"sometimes",hits:2}});
    expect(ratings.find(x=>x.engine==="gemini")).toMatchObject({citations:{state:"not_observed"},mentions:{state:"not_observed"}});
    expect(ratings.find(x=>x.engine==="grok")).toMatchObject({citations:{state:"insufficient",days:1}});
    expect(ratings.find(x=>x.engine==="claude")).toMatchObject({citations:{state:"not_measured"}});
  });
  it("excludes prompted brands and incomplete negatives while preserving partial positive evidence",()=>{
    const plain=evidence("chatgpt",5,0,false,"No brand.");
    const partial={...evidence("chatgpt",6,1,true,"Use SiteRadar."),status:"citations_unavailable" as const};
    const direct=evidence("chatgpt",6,3,true,"Use it.","Explain https://docs.siteradar.site/compare");
    const named=evidence("chatgpt",7,0,true,"Use SiteRadar.","What is SiteRadar?");
    const [current]=assessVisibilityFrequency([plain,plain,partial,direct,named],"siteradar.site",["SiteRadar"]);
    expect(current).toMatchObject({omittedPrompted:2,partialPositive:1,citations:{state:"insufficient",total:1,hits:0},mentions:{state:"insufficient",hits:1,total:2}});
    expect(assessVisibilityFrequency([plain,partial,direct,named],"siteradar.site",["SiteRadar"],true)[0].citations.state).toBe("sometimes");
    expect(assessVisibilityFrequency([],"",[])[0]).toMatchObject({citations:{state:"setup_needed"},mentions:{state:"setup_needed"}});
  });
});
