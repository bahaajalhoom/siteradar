import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(".firebase/export");
const mime = { js:"text/javascript",css:"text/css",html:"text/html",woff2:"font/woff2",svg:"image/svg+xml" };
const local = createServer(async (req,res) => {
  try {
    const path = new URL(req.url,"http://127.0.0.1").pathname;
    const file = resolve(root, "." + (path.endsWith("/") ? path + "index.html" : path));
    if (!file.startsWith(root+"/")) return res.writeHead(400).end();
    const body = await readFile(file);
    res.writeHead(200,{"Content-Type":mime[file.split(".").at(-1)] ?? "application/octet-stream"}).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => local.listen(0,"127.0.0.1",resolve));
let browser;
try {
  const origin = "http://127.0.0.1:" + local.address().port;
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1440,height:900}});
  page.setDefaultTimeout(5000);
  let payloadRequests = 0;
  await page.route("**/*", async route => {
    const request = route.request();
    if ((request.postData() ?? "").includes("PRIVATE MARKER") || request.url().includes("PRIVATE%20MARKER")) payloadRequests++;
    if (!request.url().startsWith(origin+"/")) return route.abort();
    return route.continue();
  });
  await page.goto(origin+"/content-editor/");
  await page.getByRole("heading",{name:"SEO Content Editor"}).waitFor();
  await page.getByLabel("Title tag",{exact:true}).fill("Notes about SEO");
  await page.getByLabel("Target phrase (optional)",{exact:true}).fill("SEO");
  await page.getByLabel("Draft content",{exact:true}).fill("# SEO guide\n\nPRIVATE MARKER with SEO.\n\n### Skipped heading");
  await page.getByText("Some headings skip a level.",{exact:false}).waitFor();
  await page.getByText("Notes about SEO",{exact:true}).waitFor();
  await page.getByText("Found",{exact:true}).first().waitFor();
  await page.getByText("View outline",{exact:true}).click();
  await page.getByText("Line 5 · skips a level",{exact:true}).waitFor();
  const review=page.getByRole("region",{name:"3. Review and hand off",exact:true});
  const download=review.getByRole("button",{name:"Download approved draft package",exact:true});
  assert(await download.isDisabled());
  await page.getByLabel("Website address",{exact:true}).fill("https://example.test/");
  await page.getByLabel("Target page address",{exact:true}).fill("https://example.test/guide");
  await page.getByText("Plan a batch of page updates",{exact:true}).click();
  await page.getByLabel("Existing page URLs",{exact:true}).fill("https://example.test/guide\nhttps://example.test/about");
  await page.getByLabel("First review date",{exact:true}).fill("2026-12-07");
  await page.getByRole("button",{name:"Preview dated plan",exact:true}).click();
  await page.getByText("2 pages planned;",{exact:false}).waitFor();
  await page.getByLabel("Audience",{exact:true}).fill("New developers");
  await page.getByLabel("Page goal",{exact:true}).fill("Help developers get started");
  await page.getByLabel("Search intent",{exact:true}).fill("Informational");
  await page.getByLabel("Meta description",{exact:true}).fill("Learn to review a site before updating it.");
  for (const item of await review.getByRole("checkbox").all()) await item.check();
  assert(await download.isEnabled());
  const handed=page.waitForEvent("download");
  await download.click();
  const payload=JSON.parse(await readFile(await (await handed).path(),"utf8"));
  assert.equal(payload.kind,"manual_editorial_handoff");
  assert.equal(payload.brief.target,"https://example.test/guide");
  await page.getByLabel("Title tag",{exact:true}).fill("Changed title after review");
  assert(await download.isDisabled(),"An edit must invalidate approval");
  assert.equal(await review.getByRole("checkbox",{checked:true}).count(),0);
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  const main = page.getByRole("main");
  assert.equal(await main.getAttribute("dir"),"rtl");
  await page.getByRole("heading",{name:"محرر محتوى SEO"}).waitFor();
  await page.setViewportSize({width:390,height:844});
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),"Mobile editor overflows horizontally");
  await page.reload();
  const body = page.getByLabel("نص المسودة",{exact:true});
  await body.waitFor();
  assert.equal(await body.inputValue(),"","Draft must not persist after reloading");
  assert.equal(payloadRequests,0,"Draft text leaked into a network request");
  console.log("Content editor passed: live outline, Arabic switch, mobile layout, and local-only draft.");
} finally {
  await browser?.close();
  local.close();
}
