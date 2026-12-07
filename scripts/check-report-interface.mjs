import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { visibilityStorageKey } from "../lib/visibility-storage.ts";
import { scoreAuditV2 } from "../lib/audit-v2.ts";

const hidden = process.env.EXPECT_AI_VIS_HIDDEN === "1";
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
  const findings = [
    { ruleId: "REVIEW-LOW", category: "aeo", title: "Answer needs more context", severity: "low", status: "needs_review" },
    { ruleId: "NOTICE-SOURCE", category: "aio", title: "Optional source reference", severity: "notice", status: "observed" },
    { ruleId: "TECH-PASS", category: "technical", title: "Technical check passed", severity: "high", status: "passed" },
    { ruleId: "CONTENT-PASS", category: "content", title: "Content check passed", severity: "high", status: "passed" },
    { ruleId: "UNTESTED-CHECK", category: "technical", title: "Unmeasured response coverage", severity: "high", status: "unknown" },
  ].map(x => ({ ...x, ruleVersion: "2.0.0", scope: "url", affectedUrls: [url], eligibleUrls: [url], description: "Fixture finding evidence", evidence: [{ url, excerpt: "Demonstration excerpt" }], confidence: .85, impact: "content", source: "HTML", estimatedEffort: "small", dedupeKey: x.ruleId, recommendation: "Confirm the page text first." }));
  const scoringInputs = { sampleUrls: [url], siteCoverage: .5 };
  const auditV2 = { auditVersion: "2", ruleVersion: "2.0.0", mode: "visible", measuredAt: "2026-12-06T14:00:00Z",
    ...scoreAuditV2({ ...scoringInputs, checks: findings }), scoringInputs,
    crawl: { analyzed: 6, discovered: 12, eligible: 6, coverage: null, sampleCoverage: .5, limits: { pages: 100, depth: null }, skipped: [{ reason: "robots", count: 1, examples: [url+"hidden"] }] },
    visibility: { organic: { observations: 0, latestAt: null, sources: [] }, ai: { observations: 1, latestAt: "2026-12-06T14:00:00Z", sources: ["SerpApi"] },
      aiQueries: [
        { engine:"Google AI Overview", provider:"SerpApi", phrase:"audit tool", checkedAt:"2026-12-06T14:00:00Z", language:"en", device:"Desktop", market:"US", state:"citations_observed", citations:2, siteCitations:1 },
        { engine:"Google AI Overview", provider:"SerpApi", phrase:"SEO checks", checkedAt:"2026-12-06T14:00:00Z", language:"en", device:"Desktop", market:"US", state:"data_incomplete", citations:0, siteCitations:0 },
        { engine:"Google AI Mode", provider:"SerpApi", phrase:"website tooling", checkedAt:"2026-12-06T14:00:00Z", language:"en", device:"Desktop", market:"US", state:"citations_observed", citations:2, siteCitations:0 },
        { engine:"OpenAI API web search", provider:"OpenAI API",model:"fixture-model",queryKind:"named_domain", phrase:"What is example.test?", checkedAt:"2026-12-06T14:00:00Z", language:"en", device:"API", market:"US", state:"citations_observed", citations:1, siteCitations:1,sourceLinks:["https://example.test/source"] },
        { engine:"Claude API web search", provider:"Anthropic API", model:"fixture-claude", queryKind:"user_topic", phrase:"SEO tools",checkedAt:"2026-12-06T14:00:00Z", language:"en", device:"API", market:"", state:"data_incomplete",citations:0,siteCitations:0 }
      ] },
    checks: findings, baseline: { score: 84, scores: [] },
    aeoCoverage: { candidates: 8, questionPages: 4, missingNearby: 1, vagueCandidates: 1, rated: 0, good: 0, moderate: 0, weak: 0 },
  };
  const audit = { id: "ui-audit-fixture", projectId: "fixture", name: "Example", url, status: "completed", createdAt: auditV2.measuredAt,
    config: { url, country: "United States", language: "English", device: "Desktop", maxPages: 100, keywords: [], authorized: true },
    pages: [{url,status:200,title:"Current fixture title",description:"",canonical:url,indexable:true,rendered:false,h1:[],schema:[]}],
    findings: [], score: 84, scores: [], events: [], auditV2,
    rankings:[{phrase:"website audit",provider:"dataforseo",position:3,url,checkedAt:auditV2.measuredAt,searched:3,
      results:[{url,position:3,title:"Main",domain:"example.test"},{url:url+"guide",position:4,title:"Guide",domain:"example.test"}]}] };
  audit.config.keywords=["website audit"];
  const previousJob = {...audit,id:"reference-audit",createdAt:"2026-12-05T14:00:00Z",
    pages:[{...audit.pages[0],title:"Previous fixture title"}],
    auditV2:{...auditV2,measuredAt:"2026-12-05T14:00:00Z"}};
  const partial = { ...audit, id: "interrupted-fixture", status: "failed", finishedAt: "2026-12-06T14:15:00Z",
    startedAt: "2026-12-06T14:00:00Z", error: "Worker restarted during this scan. Run a new scan to retry.",
    pages: [{url, title:"Saved page"}] };
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  const postedAudits = [];
  let googleAttempts=0, pairedRequests=0, supplyPairs=false, manyPriorities=false;
  const largeAudit={...audit,auditV2:{...auditV2,checks:[...findings,...Array.from({length:7},(_,i)=>({...findings[0],ruleId:"COMPACT-"+i,dedupeKey:"compact-"+i,title:"Sample extra priority "+i,status:"observed"}))]}};
  await page.route("https://api-siteradar.apps.taqat.academy/**", async route => {
    const requestUrl=new URL(route.request().url());
    const path=requestUrl.pathname;
    if (path === "/api/pro/google/status") {
      googleAttempts++;
      if (supplyPairs) return route.fulfill({json:{data:{configured:true,connected:true,queryPagePairs:true,
        searchConsole:{granted:true,propertyId:"sc-domain:example.test"},analytics:{granted:false,propertyId:null}}},
        headers:{"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"}});
      return route.fulfill({status:googleAttempts===1?503:200,
        headers:{"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"},
        json:googleAttempts===1?{error:"Google is temporarily unavailable."}:{data:{
          configured:true,connected:false,searchConsole:{granted:false,propertyId:null},analytics:{granted:false,propertyId:null},
        }}});
    }
    if (path === "/api/pro/google/search/report" && requestUrl.searchParams.get("view")==="query-page") {
      pairedRequests++;
      return route.fulfill({json:{data:{property:"sc-domain:example.test",checkedAt:auditV2.measuredAt,rowLimit:250,
        days:{previous:{startDate:"2026-11-21",endDate:"2026-11-27"},current:{startDate:"2026-11-28",endDate:"2026-12-04"}},
        current:[{keys:["website audit",url],clicks:4,impressions:60,position:7},
          {keys:["website audit",url+"guide"],clicks:2,impressions:25,position:6}],
        previous:[{keys:["website audit",url],clicks:12,impressions:90,position:3}]}},
        headers:{"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"}});
    }
    if (path === "/api/audits" && route.request().method() === "POST") postedAudits.push(route.request().postDataJSON());
    const response = path === "/api/integrations" ? { data: { serpapi: true, personalSerpapi: true, googleAiMode: true, platformAi: true } }
      : path === "/api/audits" && route.request().method() === "POST" ? { data: audit }
      : path === "/api/auth/session" ? { data: { id: "fixture", name: "UI Fixture", email: "fixture@example.test" } }
      : path === "/api/audits" ? { data: [manyPriorities?largeAudit:audit, partial, previousJob] } : path.endsWith("/"+partial.id) ? { data: partial } : path.startsWith("/api/audits/") ? { data: manyPriorities?largeAudit:audit } : { data: null };
    const headers = { "Access-Control-Allow-Origin": host, "Access-Control-Allow-Credentials": "true" };
    await route.fulfill({ json: response, headers });
  });
  const base = host + "/app/audits/" + audit.id;
  await page.goto(base);
  await page.getByRole("heading", { name: "Overall audit score" }).waitFor();
  await page.getByText("The crawl can report coverage of discovered URLs",{exact:false}).waitFor();
  const actions=page.getByRole("region",{name:"Repair priorities",exact:true});
  await actions.getByText("Review first",{exact:true}).waitFor();
  assert(await actions.getByRole("button",{name:"Add to plan",exact:true}).isHidden());
  const firstFix=actions.getByRole("button",{name:"View fix: Answer needs more context",exact:true});
  await firstFix.press("Enter");
  await actions.getByRole("heading",{name:"What to change",exact:true}).waitFor();
  await actions.getByRole("heading",{name:"Affected pages",exact:true}).waitFor();
  await actions.locator("[data-priority-row]").first().getByText(url,{exact:true}).waitFor();
  assert.equal(await actions.getByRole("button",{name:"Hide fix: Answer needs more context",exact:true}).getAttribute("aria-expanded"),"true");
  await actions.getByRole("button",{name:"Add to plan",exact:true}).click();
  await actions.getByLabel("Owner",{exact:true}).fill("QA fixture");
  await actions.getByRole("combobox",{name:/Task status/}).selectOption("ready_to_verify");
  await actions.getByRole("heading",{name:"What to change",exact:true}).waitFor();
  await actions.getByText("Manage repair plan (1)",{exact:true}).click();
  await actions.getByRole("button",{name:"Verify with a targeted scan",exact:true}).waitFor();
  const planDownload=page.waitForEvent("download");
  await actions.getByRole("button",{name:/Download repair plan/}).click();
  const plan=JSON.parse(await readFile(await (await planDownload).path(),"utf8"));
  assert.equal(plan.tasks[0].finding,"REVIEW-LOW");
  assert.equal(plan.tasks[0].assignee,"QA fixture");
  assert.equal(plan.tasks[0].stage,"ready_to_verify");
  await actions.getByRole("button",{name:"Remove from plan",exact:true}).click();
  await actions.getByLabel("Import repair plan",{exact:true}).setInputFiles({
    name:"plan.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(plan)),
  });
  assert.equal(await actions.getByLabel("Owner",{exact:true}).inputValue(),"QA fixture");
  await actions.getByText("Compare with an earlier scan",{exact:true}).click();
  await actions.getByText("Compare page snapshots",{exact:true}).click();
  await actions.getByText("Previous fixture title",{exact:true}).waitFor();
  await actions.getByText("Current fixture title",{exact:true}).waitFor();
  await actions.getByText("Verify a plan from an earlier audit",{exact:true}).click();
  await actions.getByLabel("Select plan to verify",{exact:true}).setInputFiles({
    name:"previous-plan.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({
      ...plan,auditId:previousJob.id,auditMeasuredAt:previousJob.auditV2.measuredAt,
    })),
  });
  await actions.getByText("Needs human review",{exact:true}).waitFor();
  assert.equal(postedAudits.length,0,"Verifying saved evidence must not queue a new scan");
  await actions.getByRole("button",{name:"Verify with a targeted scan",exact:true}).click();
  const targeted=page.getByRole("dialog");
  await targeted.waitFor();
  assert.equal(await targeted.locator('textarea[name="includedUrls"]').inputValue(),url);
  assert.equal(postedAudits.length,0,"Opening verification must not queue a scan");
  await targeted.getByRole("button",{name:"Close",exact:true}).click();
  await page.getByRole("button",{name:/Google Search Console/}).click();
  await page.getByText("Google is temporarily unavailable.",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Retry Google reporting",exact:true}).click();
  await page.getByText("Connect Search Console in Integrations to load its data.",{exact:true}).waitFor();
  assert.equal(googleAttempts,2);
  if (hidden) {
    assert.equal(await page.getByRole("region", { name: "Observed AI visibility" }).count(), 0);
    assert.equal(await page.getByText("AI visibility query results", { exact:false }).count(), 0);
  } else {
  const visibility = page.getByRole("region", { name: "Observed AI visibility" });
  await visibility.getByRole("heading",{name:"OpenAI API web search"}).waitFor();
  await visibility.getByText("The question named the domain. This is not unprompted discovery.").waitFor();
  await visibility.getByRole("link",{name:"example.test",exact:true}).waitFor();
  await visibility.getByRole("heading",{name:"Claude API web search"}).waitFor();
  await visibility.getByText("No usable measurement.",{exact:true}).waitFor();
  const row = name => visibility.getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) });
  await row("Google AI Overview").getByText("1/1", { exact: true }).waitFor();
  await row("Google AI Mode").getByText("0/1", { exact: true }).waitFor();
  assert.equal(await row("Google AI Mode").getByText("Not measured", { exact: true }).count(), 1);
  const sample = { engine:"chatgpt", query:"What audit tools are there?", checkedAt:"2026-12-05T09:00:00.000Z", source:"manual", status:"observed", answer:"Example Brand is one option.", citations:[url] };
  await page.evaluate(({ key, sample }) => {
    localStorage.setItem(key, JSON.stringify({ siteDomain:"other.example", brands:"Example Brand", observations:[sample] }));
  }, { key: visibilityStorageKey, sample });
  await page.reload();
  await row("ChatGPT").getByText("Not measured", { exact: true }).first().waitFor();
  assert.equal(await row("ChatGPT").getByText("1/1", { exact: true }).count(), 0);
  await page.evaluate(({ key, sample }) => {
    localStorage.setItem(key, JSON.stringify({ siteDomain:"www.example.test", brands:"Example Brand", observations:[sample] }));
  }, { key: visibilityStorageKey, sample });
  await page.reload();
  await row("ChatGPT").getByText("1/1", { exact: true }).first().waitFor();
  assert.equal(await row("ChatGPT").getByText("1/1", { exact: true }).count(), 2);
  assert.equal(await row("Gemini").getByText("Not measured", { exact: true }).count(), 2);
  }
  await page.getByText("99.8 / 100", { exact: true }).waitFor();
  await page.getByText("100.0 / 100", { exact: true }).first().waitFor();
  await page.getByRole("heading", { name: "Website and SEO", exact: true }).waitFor();
  await page.getByRole("heading", { name: hidden ? "Answer and content readiness" : "Answers and AI visibility readiness", exact: true }).waitFor();
  assert.equal(await page.getByText("Original audit", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Audit v1 baseline", { exact: true }).count(), 0);
  await page.getByRole("heading", { name: "Biggest section deductions" }).waitFor();
  const aioMissing=page.getByRole("article").filter({has:page.getByRole("heading",{name:"AIO citation quality",exact:true})});
  await aioMissing.getByText("Why there is no score",{exact:true}).waitFor();
  await aioMissing.getByText("The saved checks do not establish citation quality",{exact:false}).waitFor();
  assert.equal(await aioMissing.getByText(/\/ 100/).count(),0);
  assert.deepEqual(await aioMissing.locator("dl").first().locator("dd").allTextContents(),["—","—"]);
  await page.getByText("−1.2 pts", { exact: true }).first().waitFor();
  const aeoCard = page.getByRole("article").filter({ has: page.getByRole("heading", { name: "AEO answer quality" }) });
  const deductionSummary = aeoCard.locator("summary").filter({ hasText: "What affected this score?" });
  await deductionSummary.click();
  await aeoCard.getByText("1 of 1 sampled pages affected", { exact: false }).waitFor({ state: "visible" });
  await deductionSummary.click();
  const cardSummary = page.locator("summary").filter({ hasText: "Measurement details" }).first();
  await cardSummary.click();
  assert(await cardSummary.evaluate(el => el.parentElement.open));
  if (process.env.SITERADAR_TEST_SCREENSHOTS) {
    await cardSummary.click();
    await page.screenshot({ path: "/tmp/siteradar-overview-desktop.png" });
  }
  await page.getByRole("link", { name: "View findings", exact: true }).first().click();
  await page.getByRole("button", { name: /Needs attention/ }).waitFor();
  const aeoGroup = page.getByRole("region", { name: "AEO answer quality" });
  const aioGroup = page.getByRole("region", { name: "AIO citation quality" });
  await aioGroup.getByText("Optional source reference", { exact: true }).waitFor();
  assert.equal(await aioGroup.getByText(/\/ 100/).count(), 0, "Unmeasured score must not show as zero");
  await aeoGroup.getByText("98.8 / 100", { exact: true }).waitFor();
  const issue = aeoGroup.locator("summary").filter({ hasText: "Answer needs more context" });
  assert.equal(await page.getByText("Unmeasured response coverage", { exact: true }).count(), 0);
  await issue.click();
  await page.getByText("Demonstration excerpt", { exact: false }).first().waitFor({ state: "visible" });
  await page.getByRole("button", { name: /All checks/ }).click();
  await page.getByText("Unmeasured response coverage", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Open full repair brief" }).click();
  const brief = page.getByLabel("Your repair brief", { exact: true });
  await brief.waitFor();
  const content = await brief.textContent();
  assert(content.includes("REVIEW-LOW") && content.includes("NOTICE-SOURCE") && !content.includes('"ruleId": "UNTESTED-CHECK"'));
  assert(content.includes('"measurementGaps"') && content.includes('"verification"') && content.includes('"category": "aio"'));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base);
  await page.getByRole("heading", { name: "Overall audit score" }).waitFor();
  await deductionSummary.click();
  await aeoCard.getByText("−1.2 pts", { exact: true }).waitFor({ state: "visible" });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Mobile page overflows horizontally");
  if (process.env.SITERADAR_TEST_SCREENSHOTS) await page.screenshot({ path: "/tmp/siteradar-overview-mobile.png" });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("link", { name: "View findings", exact: true }).first().click();
  await aeoGroup.locator("summary").filter({ hasText: "Answer needs more context" }).click();
  await aeoGroup.getByText("Demonstration excerpt", { exact: false }).waitFor({ state: "visible" });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Mobile findings overflow horizontally");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base);
  await page.getByRole("button", { name: "Scan settings" }).click();
  const dialog = page.getByRole("dialog");
  if (hidden) {
    assert.equal(await dialog.getByRole("checkbox",{name:/Check Google AI Mode|Measure AI visibility/}).count(),0);
    await dialog.getByRole("button", { name: "Start website audit" }).click();
    await dialog.waitFor({state:"hidden"});
    assert(!Object.hasOwn(postedAudits.at(-1),"trackPlatformAi"));
    assert(!Object.hasOwn(postedAudits.at(-1),"trackGoogleAiMode"));
  } else {
  const aiModeOptIn = dialog.getByRole("checkbox", { name: /Check Google AI Mode with this audit/ });
  await aiModeOptIn.waitFor();
  const directOptIn=dialog.getByRole("checkbox",{name:/Measure AI visibility through SiteRadar/});
  await directOptIn.check();
  assert.equal(await aiModeOptIn.isChecked(), false);
  await aiModeOptIn.check();
  await dialog.getByRole("button", { name: "Start website audit" }).click();
  await dialog.getByText("Enter or edit at least one search phrase yourself", { exact: false }).waitFor();
  assert.equal(postedAudits.length, 0);
  await dialog.getByText("Keywords & city",{exact:true}).click();
  await dialog.getByRole("textbox", { name: /Keywords/ }).fill("website audit tools");
  await dialog.getByRole("button", { name: "Start website audit" }).click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(postedAudits.at(-1).trackGoogleAiMode, true);
  assert.equal(postedAudits.at(-1).trackPlatformAi, true);
  assert.deepEqual(postedAudits.at(-1).keywords, ["website audit tools"]);
  assert.equal(postedAudits.at(-1).keywordSource, "provided");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(host + "/app/audits/" + partial.id);
  await page.getByText("Scan failed · partial observations saved",{exact:true}).waitFor();
  await page.getByText("Finished at",{exact:true}).waitFor();
  await page.getByText("Partial report. Only evidence saved",{exact:false}).waitFor();
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.getByText("فشل الفحص · تم حفظ نتائج جزئية",{exact:true}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Interrupted RTL audit overflows");
  await page.evaluate(()=>localStorage.setItem("siteradar-ui-language","en"));
  await page.goto(base+"/keywords/");
  const targets=page.getByRole("region",{name:"Keyword-to-page map",exact:true});
  await targets.getByText("Partial result set",{exact:false}).click();
  await targets.getByRole("combobox",{name:/Preferred page to review/}).selectOption(url+"guide");
  const targetDownload=page.waitForEvent("download");
  await targets.getByRole("button",{name:/Download target map/}).click();
  const mapFile=JSON.parse(await readFile(await (await targetDownload).path(),"utf8"));
  assert.equal(mapFile.targets[0].target,url+"guide");
  assert.equal(mapFile.targets[0].provider,"DataForSEO");
  supplyPairs=true;
  await page.goto(base);
  await page.getByRole("button",{name:/Google Search Console/}).click();
  const pairButton=page.getByRole("button",{name:"Load query and page opportunities",exact:true});
  await pairButton.waitFor();
  assert.equal(pairedRequests,0);
  await pairButton.click();
  const pairPanel=page.getByRole("region",{name:"Search Console: query and page opportunities",exact:true});
  await pairPanel.getByText("Review overlap",{exact:false}).last().waitFor();
  await pairPanel.getByText("8 clicks lost",{exact:false}).waitFor();
  assert.equal(pairedRequests,1);
  manyPriorities=true;
  await page.setViewportSize({width:1602,height:809});
  await page.goto(base);
  const rows=actions.locator("[data-priority-row]");
  await rows.first().waitFor();
  assert.equal(await rows.count(),3,"Overview keeps only three priorities visible at once");
  const height=await rows.first().boundingBox();
  assert(height&&height.height<75,"Collapsed priority rows must stay compact on desktop");
  if(process.env.SITERADAR_TEST_SCREENSHOTS) await actions.screenshot({path:"/tmp/siteradar-priorities-compact.png",animations:"disabled"});
  const first=await rows.first().getByRole("button",{name:/View fix/}).innerText();
  await actions.getByRole("button",{name:"Next priorities",exact:true}).click();
  assert.notEqual(await rows.first().getByRole("button",{name:/View fix/}).innerText(),first);
  await rows.first().getByRole("button",{name:/View fix/}).click();
  await rows.nth(1).getByRole("button",{name:/View fix/}).click();
  assert.equal(await actions.locator("[data-priority-row] > button[aria-expanded=true]").count(),1,"At most one priority expands at a time");
  await actions.getByRole("button",{name:"Previous priorities",exact:true}).click();
  await page.setViewportSize({width:360,height:680});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Compact priority rows must fit a small mobile viewport");
  console.log("Report UI passed: desktop/mobile, one report, expandable evidence, all checks toggle, full repair brief.");
} finally {
  await browser?.close();
  server.close();
}
