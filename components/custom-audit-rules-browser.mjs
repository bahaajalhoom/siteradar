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
  const page = await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  page.setDefaultTimeout(5000);
  let probeRequests = 0;
  await page.route("**/*", route => {
    if (route.request().url().includes("offline-check.example")) ++probeRequests;
    return route.request().url().startsWith(base+"/") ? route.continue() : route.abort();
  });
  await page.goto(base+"/custom-audit-rules/");
  await page.getByRole("heading",{name:"Custom Audit Rules"}).waitFor();
  await page.getByLabel("HTML source",{exact:true}).fill(
    '<html><head><meta http-equiv="refresh" content="0;url=https://offline-check.example/"></head><body>' +
    '<script>window.srProbe = true; fetch("https://offline-check.example/script")</script>' +
    '<img src="https://offline-check.example/img"><div data-marker="PRIVATEHTML"></div></body></html>',
  );
  await page.getByRole("button",{name:"Run checks",exact:true}).click();
  await page.getByText("Outside range",{exact:true}).waitFor();
  assert.equal(probeRequests,0);
  assert.equal(await page.evaluate(() => window.srProbe),undefined);
  const [download] = await Promise.all([
    page.waitForEvent("download"),page.getByRole("button",{name:"Export rules",exact:true}).click(),
  ]);
  assert.equal(download.suggestedFilename(),"siteradar-custom-rules.json");
  const exported = await readFile(await download.path(),"utf8");
  assert(!exported.includes("PRIVATEHTML"));
  assert.equal(JSON.parse(exported).rules[0].tag,"img");
  await page.locator('input[type="file"]').setInputFiles({name:"check.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({version:1,rules:[{name:"One image",tag:"img",min:1,max:1}]}))});
  await page.getByText("Rules imported. Nothing has been run yet.",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Run checks",exact:true}).click();
  await page.getByText("Passed",{exact:true}).waitFor();
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.getByRole("heading",{name:"قواعد تدقيق مخصّصة"}).waitFor();
  assert.equal(await page.getByRole("main").getAttribute("dir"),"rtl");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("Custom rules passed: inert source, JSON roundtrip, Arabic RTL, and mobile.");
} finally {
  await browser?.close();
  server.close();
}
