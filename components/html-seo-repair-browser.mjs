import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(".firebase/export");
const mime = {js:"text/javascript", css:"text/css", html:"text/html", woff2:"font/woff2"};
const server = createServer(async (req,res) => {
  try {
    const path = new URL(req.url,"http://localhost").pathname;
    const file = resolve(root, "." + (path.endsWith("/") ? path + "index.html" : path));
    if (!file.startsWith(root+"/")) return res.writeHead(400).end();
    res.writeHead(200,{"Content-Type":mime[file.split(".").at(-1)] ?? "application/octet-stream"}).end(await readFile(file));
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0,"127.0.0.1",resolve));
let browser;
try {
  const base = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(5000);
  let leaks = 0;
  await page.route("**/*", route => {
    const request = route.request();
    if (request.url().includes("patch-offline.example") || (request.postData() ?? "").includes("PRIVATE_SOURCE")) ++leaks;
    return request.url().startsWith(base+"/") ? route.continue() : route.abort();
  });
  await page.goto(base+"/html-seo-repair/");
  await page.getByRole("heading",{name:"HTML SEO Patch Preview"}).waitFor();
  const input = '<!doctype html><html><head><title>Old title</title></head><body><script>window.srProbe=true;fetch("https://patch-offline.example")</script><p>PRIVATE_SOURCE</p></body></html>';
  await page.getByLabel("Complete HTML source",{exact:true}).fill(input);
  await page.getByLabel("Replacement title (optional)",{exact:true}).fill("New <title>");
  await page.getByRole("button",{name:"Preview patch"}).click();
  await page.getByText("Old title",{exact:true}).waitFor();
  await page.getByText("New <title>",{exact:true}).waitFor();
  const [download] = await Promise.all([
    page.waitForEvent("download"),page.getByRole("button",{name:"Download patched HTML"}).click(),
  ]);
  assert.equal(await readFile(await download.path(),"utf8"),input.replace("Old title","New &lt;title&gt;"));
  assert.equal(await page.evaluate(() => window.srProbe),undefined);
  assert.equal(leaks,0);
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.getByRole("heading",{name:"معاينة إصلاح SEO في HTML"}).waitFor();
  assert.equal(await page.getByRole("main").getAttribute("dir"),"rtl");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("HTML patch passed: inert preview, exact-source download, Arabic and mobile.");
} finally {
  await browser?.close();
  server.close();
}
