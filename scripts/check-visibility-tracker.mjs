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
  await page.getByLabel("Google AI Mode MCP JSON").fill(JSON.stringify(response));
  await page.getByRole("button",{name:"Import MCP result"}).click();
  const google = page.getByRole("row").filter({hasText:"Google AI Mode"});
  await google.getByText("1/1",{exact:true}).waitFor();
  await page.getByLabel("Google AI Mode MCP JSON").fill(JSON.stringify({...response, query:"Other query", citationsChecked:30}));
  await page.getByRole("button",{name:"Import MCP result"}).click();
  await page.getByText("Saved. The citation list is incomplete, so this sample does not count in the citation rate.").waitFor();
  await page.reload();
  await google.getByText("1/1 (+1 partial)",{exact:true}).waitFor();
  await page.getByText("Manual tone: Neutral · SiteRadar", {exact:true}).waitFor();
  assert.equal(await page.getByText("Tone: no answer text", {exact:true}).count(), 2);
  await page.getByText("Edit tone review", {exact:true}).click();
  await page.getByRole("button", {name:"Remove review"}).click();
  await page.getByRole("list", {name:"Manual tone counts"}).getByText("Neutral: 0", {exact:true}).waitFor();
  await page.getByText("Tone: not reviewed", {exact:true}).waitFor();
  await page.getByRole("link", { name: longCitation }).waitFor();
  await page.getByLabel("Google AI Mode MCP JSON").fill(JSON.stringify({
    ...response, checkedAt:"2026-12-05T17:00:00Z", status:"not_cited_in_this_answer", sourceLinks:["https://old-source.example/"],
  }));
  await page.getByRole("button",{name:"Import MCP result"}).click();
  await page.getByLabel("Google AI Mode MCP JSON").fill(JSON.stringify({
    ...response, checkedAt:"2026-12-07T17:00:00Z", citationsChecked:30,
  }));
  await page.getByRole("button",{name:"Import MCP result"}).click();
  await page.getByText("More recent incomplete captures were excluded from this comparison.",{exact:true}).waitFor();
  const verdict=page.getByRole("article",{name:"Google AI Mode",exact:true});
  await verdict.getByText("Not enough evidence",{exact:true}).waitFor();
  await page.getByLabel("Google AI Mode MCP JSON").fill(JSON.stringify({
    ...response, query:"Other clean website audit options", checkedAt:"2026-12-06T08:00:00Z",
  }));
  await page.getByRole("button",{name:"Import MCP result"}).click();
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
  console.log("Visibility Tracker evidence entry, citations, mentions, competitor gap, incomplete imports, manual quote-backed tone reviews, and reload passed.");
} finally { await browser?.close(); server.close(); }
