import { expect, it } from "vitest";
import { changeCampaignState, openCampaign, readCampaign, recordOutcome } from "./content-batch-progress";
import { planContentBatch } from "./content-batch-plan";
const scope="https://example.test";
const pages=[scope+"/a",scope+"/b"];
const weeks=[{on:"2026-12-07",urls:[pages[0]]},{on:"2026-12-14",urls:[pages[1]]}];
const original=openCampaign(scope,10,1,weeks);
const read=(changes:Record<string,unknown>)=>readCampaign(JSON.stringify({...original,...changes}),scope);

it("round trips statuses and manual UTC evidence without changing the checklist",()=>{
  const reviewed=recordOutcome(original,pages[0],"reviewed","2026-12-08");
  const skipped=recordOutcome(reviewed,pages[1],"skipped","2026-12-15");
  const paused=changeCampaignState(skipped,"paused");
  expect(readCampaign(JSON.stringify(paused),scope+"/")).toEqual({ok:true,campaign:paused});
  expect(paused.outcomes).toEqual([{url:pages[0],outcome:"reviewed",on:"2026-12-08"},{url:pages[1],outcome:"skipped",on:"2026-12-15"}]);
  expect(recordOutcome(paused,pages[0],"pending","2026-12-15")).toBe(paused);
  expect(recordOutcome(changeCampaignState(paused,"active"),pages[0],"pending","2026-12-15").outcomes).toHaveLength(1);
  const stopped=changeCampaignState(paused,"stopped");
  expect(changeCampaignState(stopped,"active")).toBe(stopped);
  expect(recordOutcome(stopped,pages[1],"pending","2026-12-15")).toBe(stopped);
});

it("opens legacy dated checklists only on the same site",()=>{
  const legacy={type:"manual-content-update-plan",scope,maxPages:10,perWeek:1,weeks,total:2};
  expect(readCampaign(JSON.stringify(legacy),scope)).toEqual({ok:true,campaign:original});
  expect(readCampaign(JSON.stringify(legacy),"https://other.test")).toEqual({ok:false,reason:"scope"});
  expect(readCampaign(JSON.stringify({...legacy,total:3}),scope).ok).toBe(false);
});

it("rejects edited dates, limits, origins, duplicate URLs and invalid outcomes",()=>{
  expect(read({type:"future-format"}).ok).toBe(false);
  expect(read({state:"scheduled"}).ok).toBe(false);
  expect(read({perWeek:0}).ok).toBe(false);
  expect(read({maxPages:1}).ok).toBe(false);
  expect(read({weeks:[weeks[0],{...weeks[1],on:"2026-12-15"}]}).ok).toBe(false);
  expect(read({weeks:[weeks[0],{...weeks[1],urls:[pages[0]]}]}).ok).toBe(false);
  expect(read({weeks:[{...weeks[0],urls:["https://other.test/"]}]}).ok).toBe(false);
  expect(read({weeks:[{...weeks[0],urls:["https://example.test/x\nhttps://other.test/"]}]}).ok).toBe(false);
  const outcome={url:pages[0],outcome:"reviewed",on:"2026-12-07"};
  expect(read({outcomes:[outcome,outcome]}).ok).toBe(false);
  expect(read({outcomes:[{...outcome,on:"2026-02-30"}]}).ok).toBe(false);
  expect(read({outcomes:[{...outcome,url:scope+"/unknown"}]}).ok).toBe(false);
  expect(read({outcomes:[{...outcome,outcome:"published"}]}).ok).toBe(false);
  expect(recordOutcome(original,scope+"/unknown","reviewed","2026-12-15")).toBe(original);
  expect(planContentBatch(scope,pages.join("\n"),"9999-12-29",1,10)).toEqual({ok:false,reason:"date"});
});
