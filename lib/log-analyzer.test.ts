import { describe, expect, it } from "vitest";
import { analyzeCrawlerLogs } from "./log-analyzer";
const line = (path: string, status: number, agent: string, date="06/Dec/2026:10:40:00 +0200") =>
  `192.0.2.2 - - [${date}] "GET ${path} HTTP/1.1" ${status} 25 "-" "${agent}"`;
describe("crawler access logs",()=>{
  it("counts suspected crawler requests and strips query strings and addresses from results",()=>{
    const result=analyzeCrawlerLogs([line("/page?token=private",503,"Googlebot"),line("/page?token=other",404,"GPTBot"),
      line("/good",301,"OAI-SearchBot"),line("/cached",304,"Googlebot"),line("/page",200,"Browser"),line("/normal",200,"FakeGooglebotX")].join("\n"));
    expect(result).toMatchObject({parsed:6,skipped:0,earliest:"2026-12-06T08:40:00.000Z",summary:{requests:4,redirects:1,clientErrors:1,serverErrors:1}});
    expect(result.errorPaths).toEqual([{path:"/page",requests:2,redirects:0,clientErrors:1,serverErrors:1}]);
    expect(JSON.stringify(result)).not.toMatch(/192\.0\.2\.2|private|other/);
  });
  it("reports skipped input and chart limits without pretending coverage",()=>{
    const valid=line("/robots.txt",200,"Bingbot","01/Dec/2026:00:00:00 +0000");
    const out=analyzeCrawlerLogs([line("/bad",404,"GPTBot","31/Nov/2026:00:00:00 +0000"),"not combined format",valid].join("\n"));
    expect(out).toMatchObject({processed:3,parsed:1,skipped:2,truncated:false});
    expect(analyzeCrawlerLogs(Array(50001).fill(valid).join("\n"))).toMatchObject({processed:50000,truncated:true});
  });
});
