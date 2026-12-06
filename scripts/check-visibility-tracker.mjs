import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(".firebase/export");
const mime = { js: "text/javascript", css: "text/css", json: "application/json", html: "text/html", svg: "image/svg+xml" };
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve(root, "." + (/\.[a-z0-9]+$/i.test(path) ? path : path.replace(/\/$/, "") + "/index.html"));
    if (!file.startsWith(root + "/")) return res.writeHead(400).end();
    const bytes = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[file.split(".").at(-1)] ?? "application/octet-stream" }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base + "/ai-visibility/");
  await page.getByLabel("Website domain").fill("siteradar.site");
  await page.getByLabel("Brand aliases").fill("SiteRadar");
  await page.getByLabel("Competitor domains").fill("example.com");
  await page.getByText("Add captured answer manually").click();
  await page.getByLabel("Query", { exact:true }).fill("Best website audit tool");
  const longCitation = "https://example.com/" + "long-url-segment".repeat(20);
  await page.getByLabel(/Citation URLs/).fill("https://example.com/competitor\n" + longCitation);
  await page.getByLabel(/Answer text/).fill("SiteRadar is one option.");
  await page.getByRole("button", {name:"Save observation"}).click();
  const chatgpt = page.getByRole("row").filter({hasText:"ChatGPT"});
  await chatgpt.getByText("0/1",{exact:true}).waitFor();
  await chatgpt.getByText("1/1",{exact:true}).waitFor();
  await page.getByRole("link",{name:"https://example.com/competitor"}).waitFor();
  await page.getByText("Tone: not reviewed", {exact:true}).waitFor();
  await page.getByText("Review answer tone", {exact:true}).click();
  await page.getByRole("combobox", {name:"Manual tone",exact:true}).selectOption("neutral");
  await page.getByLabel("Exact supporting quote").fill("SiteRadar is the best.");
  await page.getByRole("button", {name:"Save tone review"}).click();
  await page.getByRole("alert").filter({hasText:"paste an exact quote"}).waitFor();
  await page.getByLabel("Exact supporting quote").fill("SiteRadar is one option.");
  await page.getByRole("button", {name:"Save tone review"}).click();
  await page.getByText("Manual tone: Neutral · SiteRadar", {exact:true}).waitFor();
  await page.getByRole("list", {name:"Manual tone counts"}).getByText("Neutral: 1", {exact:true}).waitFor();
  const response = { engine:"Google AI Mode", query:"Website audit options", domain:"siteradar.site",
    country:"us", language:"en", checkedAt:"2026-12-06T17:00:00Z", status:"cited",
    citationsChecked:1,sourceLinks:["https://siteradar.site/website-audit/"] };
  await page.getByText("Import a Google AI Mode JSON capture (optional)",{exact:true}).click();
  await page.getByLabel("Google AI Mode evidence JSON").fill(JSON.stringify(response));
  await page.getByRole("button",{name:"Import evidence"}).click();
  const google = page.getByRole("row").filter({hasText:"Google AI Mode"});
  await google.getByText("1/1",{exact:true}).waitFor();
  await page.getByLabel("Google AI Mode evidence JSON").fill(JSON.stringify({...response, query:"Other query", citationsChecked:30}));
  await page.getByRole("button",{name:"Import evidence"}).click();
  await page.getByText("Saved. The citation list is incomplete, so this sample does not count in the citation rate.").waitFor();
  await page.reload();
  await page.getByText("Import a Google AI Mode JSON capture (optional)",{exact:true}).click();
  await google.getByText("1/1 (+1 partial)",{exact:true}).waitFor();
  await page.getByText("Manual tone: Neutral · SiteRadar", {exact:true}).waitFor();
  assert.equal(await page.getByText("Tone: no answer text", {exact:true}).count(), 2);
  await page.getByText("Edit tone review", {exact:true}).click();
  await page.getByRole("button", {name:"Remove review"}).click();
  await page.getByRole("list", {name:"Manual tone counts"}).getByText("Neutral: 0", {exact:true}).waitFor();
  await page.getByText("Tone: not reviewed", {exact:true}).waitFor();
  await page.getByRole("link", { name: longCitation }).waitFor();
  await page.getByLabel("Google AI Mode evidence JSON").fill(JSON.stringify({
    ...response, checkedAt:"2026-12-05T17:00:00Z", status:"not_cited_in_this_answer", sourceLinks:["https://old-source.example/"],
  }));
  await page.getByRole("button",{name:"Import evidence"}).click();
  await page.getByLabel("Google AI Mode evidence JSON").fill(JSON.stringify({
    ...response, checkedAt:"2026-12-07T17:00:00Z", citationsChecked:30,
  }));
  await page.getByRole("button",{name:"Import evidence"}).click();
  await page.getByText("More recent incomplete captures were excluded from this comparison.",{exact:true}).waitFor();
  const verdict=page.getByRole("article",{name:"Google AI Mode",exact:true});
  await verdict.getByText("Not enough evidence",{exact:true}).waitFor();
  await page.getByLabel("Google AI Mode evidence JSON").fill(JSON.stringify({
    ...response, query:"Other clean website audit options", checkedAt:"2026-12-06T08:00:00Z",
  }));
  await page.getByRole("button",{name:"Import evidence"}).click();
  await verdict.getByText("Sometimes in this sample",{exact:true}).waitFor();
  await verdict.getByText("2 of 3 usable answers · 2 UTC dates",{exact:true}).waitFor();
  await page.getByText("1 added · 1 removed",{exact:true}).click();
  await page.getByRole("link",{name:"https://old-source.example/",exact:true}).waitFor();
  await page.getByRole("link",{name:"https://siteradar.site/website-audit/",exact:true}).waitFor();

  await page.getByText("Add captured answer manually").click();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height:844 });
    const layout = await page.evaluate(() => {
      const table = document.querySelector(".table-scroll");
      return { viewport: innerWidth, pageWidth: document.documentElement.scrollWidth,
        tableWidth: table?.clientWidth, tableScrollWidth: table?.scrollWidth };
    });
    assert(layout.pageWidth <= width + 1, `Tracker layout overflows: ${JSON.stringify(layout)}`);
    assert(layout.tableWidth && layout.tableScrollWidth <= layout.tableWidth + 1,
      `Engine summary unexpectedly needs horizontal scrolling: ${JSON.stringify(layout)}`);
  }
  const audited = { id:"fixture-ai-readiness",url:"https://example.test/",status:"completed",auditV2:{
    auditVersion:"2",ruleVersion:"2.0.0",mode:"visible",measuredAt:"2026-12-06T12:00:00Z",categories:[
      {category:"technical",score:82.1,state:"measured",coverage:.93},
      {category:"aeo",score:0,state:"measured",coverage:1},
      {category:"aio",score:null,state:"insufficient",coverage:null},
    ],visibility:{aiQueries:[{phrase:"website audit",engine:"Google AI Overview",checkedAt:"2026-12-06T12:00:00Z",siteCitations:1}]}
  }};
  await page.route("https://api-siteradar.apps.taqat.academy/api/audits/**", route=>route.fulfill({
    json:{data:audited},headers:{"Access-Control-Allow-Origin":base,"Access-Control-Allow-Credentials":"true"},
  }));
  await page.goto(base+"/ai-visibility/?audit=fixture-ai-readiness");
  const readiness=page.getByRole("region",{name:"Website readiness from Audit v2"});
  await readiness.getByText("82.1/100",{exact:true}).waitFor();
  await readiness.getByRole("article",{name:"AEO",exact:true}).getByText("0.0/100",{exact:true}).waitFor();
  await readiness.getByRole("article",{name:"AIO",exact:true}).getByText("Not measured",{exact:true}).waitFor();
  await readiness.getByText(/different domain/).waitFor();
  await readiness.getByRole("button",{name:"Use this domain in visibility"}).click();
  assert.equal(await page.getByLabel("Website domain").inputValue(),"example.test");
  await readiness.getByText("Extra evidence from Google AI Overview",{exact:true}).click();
  await readiness.getByText(/Site link observed/).waitFor();
  assert.equal(await page.getByRole("region",{name:"Does AI recognize my site?"}).getByText("82.1/100",{exact:true}).count(),0);
  await page.setViewportSize({width:320,height:844});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"The report readiness view overflows at 320px");
  console.log("Visibility Tracker evidence entry, citations, mentions, competitor gap, incomplete imports, manual quote-backed tone reviews, and reload passed.");
} finally { await browser?.close(); server.close(); }
