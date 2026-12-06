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
  await page.goto(base + "/log-analyzer/");
  await page.getByRole("heading", {name:"Crawler Log Analyzer"}).waitFor();
  const line = '192.0.2.2 - - [06/Dec/2026:10:40:00 +0200] "GET /broken?secret=do-not-display HTTP/1.1" 503 25 "-" "Googlebot"';
  await page.getByLabel("Log file").setInputFiles({name:"probe.log",mimeType:"text/plain",buffer:Buffer.from(line)});
  await page.getByRole("cell",{name:"/broken",exact:true}).waitFor();
  await page.getByRole("row").filter({hasText:"Googlebot"}).getByRole("cell",{name:"1",exact:true}).first().waitFor();
  assert.equal(await page.getByText(/do-not-display|192\.0\.2\.2/).count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Log analyzer overflows at mobile width");
  await page.getByRole("button",{name:"Clear results"}).click();
  assert.equal(await page.getByText("/broken",{exact:true}).count(),0);
  await page.goto(base+"/content-gap/");
  await page.getByRole("heading",{name:"Content Gap",exact:true}).waitFor();
  await page.getByLabel("Your covered topics",{exact:true}).fill("Core Web Vitals");
  await page.getByLabel("Topics",{exact:true}).first().fill("Core Web Vitals\nKeyword clustering | https://example.test/evidence");
  await page.getByRole("button",{name:"Compare topic lists"}).click();
  await page.getByRole("heading",{name:"Topics to review"}).waitFor();
  await page.getByText("Keyword clustering",{exact:true}).waitFor();
  await page.getByRole("link",{name:"https://example.test/evidence"}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Content Gap overflows at mobile width");
  await page.goto(base+"/mcp/");
  await page.getByRole("heading",{name:"SiteRadar Remote MCP"}).waitFor();
  await page.getByText("https://api-siteradar.apps.taqat.academy/mcp",{exact:true}).waitFor();
  console.log("Crawler log analysis, no displayed query/IP, mobile layout, clear and Remote MCP guide passed.");
} finally { await browser?.close(); server.close(); }
