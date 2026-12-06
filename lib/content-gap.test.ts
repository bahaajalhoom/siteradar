import {expect,it} from "vitest";
import {compareTopicInventories} from "./content-gap";
it("deduplicates topics and shows only gaps in the supplied inventory with original competitor evidence",()=>{
  const result=compareTopicInventories("أساسيات التدقيق\nCore web vitals",[
    {name:"A",inventory:"اساسيات التدقيق\nCore Web Vitals\nSEO monitoring | https://example.test/seo#sample\nSEO monitoring | https://example.test/seo"},
    {name:"B",inventory:"SEO monitoring | javascript:alert(1)\nEditorial workflow"},
  ]);
  expect(result.ownTopics).toBe(2);
  expect(result.invalidLinks).toBe(1);
  expect(result.gaps).toEqual([
    {label:"SEO monitoring",competitors:[{name:"A",urls:["https://example.test/seo"]},{name:"B",urls:[]}]},
    {label:"Editorial workflow",competitors:[{name:"B",urls:[]}]},
  ]);
});
