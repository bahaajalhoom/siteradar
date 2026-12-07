import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { scoreAuditV2 } from "../lib/audit-v2.ts";

const hidden=process.env.EXPECT_AI_VIS_HIDDEN==="1";
const root = resolve(".firebase/export");
const mime = { js: "text/javascript", css: "text/css", json: "application/json", html: "text/html", svg: "image/svg+xml", woff2: "font/woff2" };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve(root, "." + (path.startsWith("/app") ? "/app/index.html" : /\.[a-z0-9]+$/i.test(path) ? path : path.replace(/\/$/, "") + "/index.html"));
    if (!file.startsWith(root + "/")) return res.writeHead(400).end();
    res.writeHead(200, { "Content-Type": mime[file.split(".").at(-1)] ?? "application/octet-stream" }).end(await readFile(file));
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const host = "http://127.0.0.1:" + server.address().port;

let browser;
try {
  browser = await chromium.launch();
  const url = "https://example.test/";
  const measuredAt = "2026-12-06T14:00:00Z";
  const auditV2 = { auditVersion:"2", ruleVersion:"2.0.0",mode:"visible", measuredAt,
    ...scoreAuditV2({checks:[],sampleUrls:[],siteCoverage:0}), checks:[],
    crawl:{analyzed:1,discovered:1,eligible:1,coverage:1,limits:{pages:10,depth:null},skipped:[]},
    visibility:{organic:{observations:1,latestAt:measuredAt,sources:["DataForSEO"]},ai:{observations:1,latestAt:measuredAt,sources:["SerpApi"]},
      aiQueries:[{engine:"Google AI Mode",provider:"SerpApi",phrase:"website audit",checkedAt:measuredAt,language:"en",
        device:"Desktop",market:"US",state:"citations_observed",citations:2,siteCitations:0,
        sourceLinks:["https://publisher.example/guide","https://another.example/page"]},
      {engine:"Google AI Mode",provider:"SerpApi",phrase:"SEO checks",checkedAt:measuredAt,language:"en",
        device:"Desktop",market:"US",state:"data_incomplete",citations:5,siteCitations:0,
        sourceLinks:["https://publisher.example/other","http://127.0.0.1/sensitive"]},
      {engine:"OpenAI API web search",provider:"OpenAI",phrase:"website audit",checkedAt:measuredAt,language:"en",
        device:"API",market:"US",queryKind:"user_topic",state:"citations_observed",citations:1,siteCitations:0,
        sourceLinks:["https://api-publisher.example/openai"]},
      {engine:"Claude API web search",provider:"Anthropic",phrase:"About example.test",checkedAt:measuredAt,language:"en",
        device:"API",market:"US",queryKind:"named_domain",state:"citations_observed",citations:1,siteCitations:0,
        sourceLinks:["https://api-publisher.example/claude"]},
      {engine:"Gemini API web search",provider:"Google",phrase:"website audit",checkedAt:measuredAt,language:"en",
        device:"API",market:"US",queryKind:"user_topic",state:"data_incomplete",citations:5,siteCitations:0,
        sourceLinks:["https://api-publisher.example/gemini"]}]},
    baseline:{score:72,scores:[]},
  };
  const audit={ id:"evidence-audit-fixture", projectId:"fixture", name:"Example",url,status:"completed",createdAt:measuredAt,
    config:{url,country:"United States",language:"English",device:"Desktop",maxPages:10,keywords:["website audit"],authorized:true},
    pages:[],findings:[],score:72,scores:[],events:[],auditV2,
    rankings:[{phrase:"website audit",provider:"dataforseo",checkedAt:measuredAt,searched:2,position:null,url:null,
      context:{requestedLocation:"United States",locationUsed:"United States",googleDomain:"google.com"},
      results:[{url:"https://rival.example/results",domain:"rival.example",title:"Result",position:2},
        {url:"https://www.rival.example/duplicate",domain:"rival.example",title:"Duplicate",position:4}]}],
  };
  const before="2026-12-05T14:00:00Z";
  const older={...audit,id:"older-evidence-audit-fixture",createdAt:before,rankings:[{
    ...audit.rankings[0],checkedAt:before,results:audit.rankings[0].results.map(item=>({...item,position:item.position===2?4:2,domain:"untrusted.example"})),
  }]};
  const page=await browser.newPage({viewport:{width:360,height:800},reducedMotion:"reduce"});
  await page.route("https://api-siteradar.apps.taqat.academy/**", route=>{
    const path=new URL(route.request().url()).pathname;
    const data=path.endsWith("/independent-competitors")? {source:"SiteRadar public catalog",status:"limited_coverage",querySource:"page_title",pages:3,domains:2,
        results:[{domain:"catalog-rival.example",title:"Website audit documentation",url:"https://catalog-rival.example/audit",checkedAt:measuredAt,
          signals:[{query:"website audit",terms:["website","audit"]}]}]}
      : path==="/api/auth/session"?{id:"fixture",name:"UI Fixture",email:"fixture@example.test"}
      : path==="/api/audits"?[audit,older]:path.startsWith("/api/audits/")?audit:null;
    return route.fulfill({json:{data},headers:{"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"}});
  });
  await page.goto(host+"/app/audits/"+audit.id+"/competitors/");
  const catalog=page.getByRole("region",{name:"Potential competitors in the SiteRadar index"});
  await catalog.getByRole("link",{name:"Website audit documentation",exact:true}).waitFor();
  await catalog.getByText("Small catalog.",{exact:false}).waitFor();
  await catalog.getByText("Matched terms:",{exact:false}).waitFor();
  const organic=page.getByRole("region",{name:"Organic search visibility rivals"});
  const ai=page.getByRole("region",{name:"AI-cited sources and gaps"});
  await organic.getByText("Configured queries with saved results: 1",{exact:true}).waitFor();
  await organic.locator("summary").getByText("rival.example",{exact:true}).click();
  await organic.getByRole("link",{name:"Open result",exact:true}).waitFor();
  assert.equal(await organic.getByRole("link",{name:"Open result",exact:true}).getAttribute("href"),"https://rival.example/results");
  assert.equal(await organic.getByText("publisher.example",{exact:true}).count(),0);
  await organic.getByText(measuredAt.replace("00Z","00.000Z"),{exact:true}).first().waitFor();
  await organic.getByText("Matched snapshot evidence",{exact:true}).click();
  await organic.getByText(before.replace("00Z","00.000Z"),{exact:true}).waitFor();

  if (hidden) { assert.equal(await ai.count(),0); } else {
  const publisher=ai.locator('details').filter({has:page.getByText("publisher.example",{exact:true})});
  await publisher.locator("summary").click();
  await publisher.getByText("Cited source; your site was not cited in this answer",{exact:false}).waitFor();
  await publisher.getByText("Cited source; no gap established",{exact:false}).waitFor();
  assert.equal(await publisher.getByRole("link",{name:"Open cited page"}).count(),2);
  assert.equal(await ai.locator('a[href*="127.0.0.1/sensitive"]').count(),0);
  const apiPublisher=ai.locator("details").filter({has:page.getByText("api-publisher.example",{exact:true})});
  await apiPublisher.getByText("Gap answers: 1",{exact:false}).first().waitFor();
  await apiPublisher.locator("summary").click();
  await apiPublisher.getByText("OpenAI API web search",{exact:true}).waitFor();
  await apiPublisher.getByText("Claude API web search",{exact:true}).waitFor();
  await apiPublisher.getByText("Gemini API web search",{exact:true}).waitFor();
  await apiPublisher.getByText("excluded from gaps",{exact:false}).waitFor();
  }
  const backlinks=page.locator("section").filter({has:page.getByRole("heading",{name:"Backlink intelligence",exact:true})}).last();
  const seed=(rows)=>({name:"backlinks.csv",mimeType:"text/csv",buffer:Buffer.from("Source URL,Target URL\n"+rows)});
  await backlinks.getByLabel(/Current snapshot.*example.test/).setInputFiles(seed("https://original.test/article,https://example.test/"));
  await backlinks.getByText("Record provenance",{exact:true}).click();
  await backlinks.getByLabel("Export source (optional)").fill("Private fixture export");
  await backlinks.getByLabel("Capture date (optional)").fill("2026-12-06");
  await backlinks.getByLabel("Coverage or filters (optional)").fill("Selected pages only");
  await backlinks.getByText("Entered by you; not confirmed by SiteRadar.",{exact:false}).waitFor();
  await backlinks.getByRole("button",{name:"Add competitor",exact:true}).click();
  await backlinks.getByLabel(/Enter the competitor’s hostname/).fill("competitor.test");
  await backlinks.getByRole("button",{name:"Use site",exact:true}).click();
  await backlinks.getByLabel(/^Competitor snapshot.*competitor.test/).setInputFiles(seed("https://referrer.test/example,https://competitor.test/guide"));
  const gaps=backlinks.getByRole("table",{name:/Only in competitor export/});
  await gaps.getByText("https://referrer.test/example",{exact:true}).waitFor();
  await gaps.getByText("https://competitor.test/guide",{exact:true}).waitFor();
  assert.equal(await gaps.getByRole("link").count(),0,"Evidence must not load or link to arbitrary URLs");
  const review=backlinks.getByRole("region",{name:"Review opportunities"});
  const exportButton=review.getByRole("button",{name:"Download reviewed shortlist"});
  const accept=review.getByRole("checkbox",{name:/I reviewed these examples/});
  assert(await exportButton.isDisabled());
  await gaps.getByRole("checkbox",{name:/Select for opportunity review.*referrer.test/}).check();
  assert(await exportButton.isDisabled());
  await accept.check();
  const download=page.waitForEvent("download");
  await exportButton.click();
  const exported=JSON.parse(await readFile(await (await download).path(),"utf8"));
  assert.equal(exported.outreachAuthorized,false);
  assert.equal(exported.project.source,"Private fixture export");
  assert.equal(exported.opportunities[0].evidence[0].targetUrl,"https://competitor.test/guide");
  await backlinks.getByLabel("Export source (optional)").first().fill("Changed fixture export");
  assert(await exportButton.isDisabled(),"Changing provenance must invalidate the approval");
  await accept.check();
  await backlinks.getByLabel(/^Competitor snapshot.*competitor.test/).setInputFiles(seed("https://alternate.test/link,https://competitor.test/replacement"));
  await gaps.getByText("https://alternate.test/link",{exact:true}).waitFor();
  assert(await exportButton.isDisabled(),"Replacing the CSV must clear shortlist and approval");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),"Competitors view overflows the viewport");
  await page.evaluate(()=>localStorage.setItem("siteradar-ui-language","ar"));
  await page.reload();
  await page.getByRole("region",{name:"نطاقات تنافسك في نتائج البحث العضوية"}).waitFor();
  if (!hidden) await page.getByRole("region",{name:"المصادر التي استشهد بها الذكاء الاصطناعي والفجوات"}).waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
  console.log("Competitor evidence browser test passed: separated sources and gaps, safe links, Arabic, mobile.");
} finally { await browser?.close(); server.close(); }
