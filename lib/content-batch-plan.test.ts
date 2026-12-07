import { expect,it } from "vitest";
import { planContentBatch } from "./content-batch-plan";
const site="https://example.test";
it("plans weekly reviews without adding pages, doubling URLs or crossing month boundaries incorrectly",()=>{
  const result=planContentBatch(site,`${site}/a\n${site}/a\n${site}/b\n${site}/c`,"2026-12-27",2,3);
  expect(result).toEqual({ok:true,total:3,duplicates:1,groups:[
    {on:"2026-12-27",urls:[site+"/a",site+"/b"]},{on:"2027-01-03",urls:[site+"/c"]},
  ]});
});
it("rejects cross-site and unsafe or excessive inputs rather than silently adding them",()=>{
  expect(planContentBatch(site,"https://elsewhere.test/","2026-12-07",2,3)).toMatchObject({ok:false,reason:"urls",row:1});
  expect(planContentBatch(site,site+"?search=abc","2026-12-07",2,3)).toMatchObject({ok:false,reason:"urls"});
  expect(planContentBatch(site,site,"2026-02-30",2,3)).toMatchObject({ok:false,reason:"date"});
  expect(planContentBatch(site,`${site}/a\n${site}/b`,"2026-12-07",1,1)).toMatchObject({ok:false,reason:"limit"});
});
