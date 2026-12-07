import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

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
  browser=await chromium.launch();
  const url="https://private-report.example/private-path";
  const marker="PRIVATE-REPORT-MARKER";
  const audit={
    id:"ui-client-summary-fixture", projectId:"fixture", name:marker,url,status:"completed", createdAt:"2026-12-06T14:00:00Z",
    config:{url,country:marker,language:"English",device:"Desktop",maxPages:5,keywords:[marker],authorized:true},
    pages:[{url,status:200,title:marker,description:marker,canonical:url,indexable:true,rendered:false,h1:[],schema:[]}],
    findings:[{id:"f1",rule:"SEO-TEST",title:marker,category:"SEO",severity:"High",pages:[url],evidence:marker,recommendation:marker,effort:"small",kind:"Observed"}],
    score:83,scores:[{category:"SEO",value:80,note:marker}],events:[],
  };
  const page=await browser.newPage({viewport:{width:430,height:850}});
  page.setDefaultTimeout(8_000);
  await page.route("https://api-siteradar.apps.taqat.academy/**",route=>{
    const path=new URL(route.request().url()).pathname;
    const data=path==="/api/auth/session"?{id:"fixture",name:"UI Fixture",email:"fixture@example.test"}:
      path==="/api/audits"?[audit]:path.startsWith("/api/audits/")?audit:null;
    assert.equal(route.request().method(),"GET");
    return route.fulfill({json:{data},headers:{"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"}});
  });
  await page.goto(host+"/app/audits/"+audit.id+"/fix-prompt/");
  await page.getByRole("link",{name:"Branded report",exact:true}).click();
  await page.getByRole("combobox",{name:/Report format/}).selectOption("summary");
  const preview=page.locator("details").filter({has:page.getByText("Preview client report",{exact:true})});
  await preview.getByRole("heading",{name:"Client audit summary",exact:true}).waitFor();
  assert.doesNotMatch(await preview.textContent(),/PRIVATE-REPORT-MARKER|private-report\.example|2026-12-06/);
  let downloading=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download report",exact:true}).click();
  const dl=await downloading;
  assert.equal(dl.suggestedFilename(),"client-audit-summary.html");
  const summary=await readFile(await dl.path(),"utf8");
  assert.match(summary,/SEO · 80\/100/);
  assert.match(summary,/High · Observed: 1 · Needs review: 0/);
  assert.doesNotMatch(summary,/PRIVATE-REPORT-MARKER|private-report\.example|2026-12-06/);
  await page.getByRole("combobox",{name:/Report format/}).selectOption("detailed");
  downloading=page.waitForEvent("download");
  await page.getByRole("button",{name:"Download report",exact:true}).click();
  const detailed=await readFile(await (await downloading).path(),"utf8");
  assert.match(detailed,/PRIVATE-REPORT-MARKER/);
  console.log("Client summary passed: preview and download use the redacted projection and generic filename; detailed report unchanged.");
} finally {
  await browser?.close();
  server.close();
}
