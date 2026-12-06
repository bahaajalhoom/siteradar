import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(".firebase/export");
const mime = { html: "text/html", css: "text/css", js: "text/javascript", svg: "image/svg+xml" };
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
  const page = await browser.newPage({ viewport: { width: 320, height: 780 } });
  const calls = [];
  await page.route("https://api-siteradar.apps.taqat.academy/api/auth/session", route => route.fulfill({
    json: { data: null }, headers: { "Access-Control-Allow-Origin": base, "Access-Control-Allow-Credentials": "true" },
  }));
  await page.goto(base + "/local-rank-grid/");
  page.on("request", request => {
    const url = new URL(request.url());
    const shellSession = request.url() === "https://api-siteradar.apps.taqat.academy/api/auth/session" && request.method() === "GET";
    if ((url.origin !== base && !shellSession) || (request.postData() ?? "").includes("capture marker")) calls.push(url.origin);
  });
  await page.getByRole("textbox", { name:"Local rank observations (CSV or TSV)" }).fill([
    "keyword,market,source,checked_at,row,col,rank,depth,lat,lon",
    '"coffee, Gaza",Gaza,capture marker,2026-12-06T12:00:00Z,1,1,2,20,31.5,34.4',
    '"coffee, Gaza",Gaza,capture marker,2026-12-06T12:00:00Z,1,2,not_found,20,,',
    '"coffee, Gaza",Gaza,capture marker,2026-12-06T12:00:00Z,2,10,,,,',
    'different keyword,Gaza,Own capture,2026-12-06T12:00:00Z,1,1,4,20,,',
  ].join("\n"));
  await page.getByRole("button", { name:"Build observation grid" }).click();
  await page.getByRole("combobox", { name:"Observation group" }).selectOption({ index:0 });
  const grid = page.getByRole("table");
  await grid.getByText("#2", { exact:true }).waitFor();
  await grid.getByText("31.5, 34.4", { exact:true }).waitFor();
  await grid.getByText("Top 20 checked", { exact:true }).waitFor();
  assert.equal(await grid.getByText("Unmeasured", { exact:true }).count(), 18);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth+1), "GeoGrid caused page overflow");
  const region = page.getByRole("region", {name:"Local rank grid scroll area"});
  assert(await region.evaluate(node=> node.scrollWidth>node.clientWidth), "Wide grid should scroll within its region");
  await page.getByRole("combobox", { name:"Observation group" }).selectOption({ index:1 });
  await grid.getByText("#4", { exact:true }).waitFor();
  assert.deepEqual(calls, []);
  await page.reload();
  assert.equal(await page.getByRole("table").count(), 0);
  console.log("GeoGrid browser regression passed: pinned rank, no-result depth, unmeasured, filters, mobile, and no persistence.");
} finally { await browser?.close(); server.close(); }
