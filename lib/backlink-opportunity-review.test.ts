import { expect, it } from "vitest";
import { backlinkOpportunityReview, backlinkReviewLimit } from "./backlink-opportunity-review";
const project={site:"example.test",name:"project.csv",source:"  Local export  "};
const competitor={site:"rival.test",name:"competitor.csv",date:"2026-12-07",coverage:"selected URLs"};
const evidence=[{sourceUrl:"https://reader.test/guide",targetUrl:"https://rival.test/tips"}];
const row={domain:"reader.test",links:2,examples:evidence};
it("exports only selected evidenced domains after review, with exact manual provenance and no outreach approval",()=>{
  const result=backlinkOpportunityReview(project,competitor,[row,{...row,domain:"unused.test"}],[row.domain,row.domain],true);
  expect(result).toMatchObject({purpose:"manual_research_only",verifiedLive:false,outreachAuthorized:false,
    project:{file:"project.csv",source:"Local export",capturedOn:null,coverage:null},
    competitor:{site:"rival.test",capturedOn:"2026-12-07",coverage:"selected URLs"},
    opportunities:[{domain:row.domain,observed:2,evidence}]});
  expect(result?.opportunities).toHaveLength(1);
});
it("does not export unreviewed, unknown, over-cap or unevidenced selections",()=>{
  expect(backlinkOpportunityReview(project,competitor,[row],[row.domain],false)).toBeNull();
  expect(backlinkOpportunityReview(project,competitor,[row],[row.domain,"unknown.test"],true)).toBeNull();
  expect(backlinkOpportunityReview(project,competitor,[{...row,examples:[]}],[row.domain],true)).toBeNull();
  const rows=Array.from({length:backlinkReviewLimit+1},(_,i)=>({...row,domain:`ref${i}.test`}));
  expect(backlinkOpportunityReview(project,competitor,rows,rows.map(row=>row.domain),true)).toBeNull();
});
