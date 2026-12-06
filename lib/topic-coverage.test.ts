import {expect,it} from "vitest";
import {evaluateTopicCoverage} from "./topic-coverage";
it("requires evidence for reported coverage without turning missing evidence into a score",()=>{
  const r=evaluateTopicCoverage("تقنية | أداء | covered | https://example.test/perf\nتقنية | اداء | covered\nتقنية | نص آخر | covered\nتقنية | فهرسة | not-covered\nbad");
  expect(r).toMatchObject({duplicates:1,skipped:1,groups:[{name:"تقنية",covered:1,partial:1,missing:1}]});
});
