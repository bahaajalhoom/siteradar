import { expect,it } from "vitest";
import { buildClientReportSummary } from "./client-report-summary";
import type { Audit } from "./types";

it("allows only fixed categories, valid scores and complete recognized finding counts",()=>{
  const audit={
    score:0,
    scores:[{category:"SEO",value:95,note:"PRIVATE NOTE"},
      {category:"AIO",value:100},{category:"AIO",value:20},
      {category:"AEO",value:990},{category:"PRIVATE LABEL",value:42}],
    pages:[{url:"https://private.test/one"}],
    findings:[{severity:"High",kind:"Observed",evidence:"PRIVATE EVIDENCE"},
      {severity:"High",kind:"Needs review"},{severity:"High",kind:"unknown"},
      {severity:"PRIVATE SEVERITY",kind:"Observed"}],
  } as unknown as Audit;
  const result=buildClientReportSummary(audit);
  expect(result.checkedPages).toBe(1);
  expect(result.overall).toBe(0);
  expect(result.scores).toEqual([{category:"SEO",value:95},{category:"AEO",value:null}]);
  expect(result.findingCounts.find(row=>row.severity==="High")).toEqual({severity:"High",observed:1,review:1});
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE|private\.test/);
});
