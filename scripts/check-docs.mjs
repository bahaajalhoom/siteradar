import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, access } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root=resolve(".firebase/export");
const noHidden=/(?:AI Visibility Tracker|Google AI Mode|AI-cited sources|SiteRadar public catalog|independent-competitors)/i;
const headers={html:"text/html",js:"text/javascript",css:"text/css",woff2:"font/woff2",svg:"image/svg+xml",txt:"text/plain"};
const server=createServer(async (req,res)=>{
  try {
    const path = decodeURIComponent(new URL(req.url,"http://localhost").pathname);
    const file=resolve(root,"." + (/\.[a-z0-9]+$/i.test(path)?path:path.replace(/\/$/,"")+"/index.html"));
    if (!file.startsWith(root+"/")) return res.writeHead(400).end();
    const data=await readFile(file);
    res.writeHead(200,{"Content-Type":headers[file.split(".").at(-1)]||"application/octet-stream"}).end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(ok=>server.listen(0,"127.0.0.1",ok));
const base="http://127.0.0.1:"+server.address().port;
let browser;
try {
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:840}});
  page.on("pageerror",error=>console.error("Browser error:", page.url(), error.message));
  const hubResponse=await page.goto(base+"/docs/");
  assert.equal(hubResponse?.status(),200);
  await page.locator(".docs-index a").first().waitFor({timeout:6000});
  const main=page.getByRole("main");
  const links=await main.locator(".docs-index a").evaluateAll(all=>all.map(a=>a.getAttribute("href")));
  assert.equal(links.length,19);
  assert.equal(new Set(links).size,links.length);
  assert.equal(await main.locator(".docs-group").count(),5);
  const sitemap=await readFile(resolve(root,"sitemap.xml"),"utf8");
  assert(!noHidden.test(sitemap));
  for (const route of links) {
    assert(sitemap.includes("https://siteradar.site"+route),route+" not in sitemap");
    const response=await page.goto(base+route);
    assert.equal(response?.status(),200,route);
    const article=page.locator(".docs-article");
    await article.locator("h1").waitFor({timeout:6000}).catch(async error=>{
      console.error("Guide:",route,await page.locator("body").innerText());
      throw error;
    });
    assert.equal(await article.locator("h1").count(),1,route);
    assert(!noHidden.test(await main.innerText()),"Hidden features advertised on "+route);
    if (route==="/docs/changelog/") {
      const dates=await article.locator("section time").evaluateAll(list=>list.map(t=>t.dateTime));
      assert(dates.length>=6 && dates.every(value=>/^\d{4}-\d{2}-\d{2}$/.test(value)));
      assert.deepEqual(dates,[...dates].sort().reverse());
      await article.getByRole("heading",{name:"Import a repair plan and compare page snapshots"}).waitFor();
      await article.getByRole("heading",{name:"Verify a repair plan against a newer audit"}).waitFor();
    }
    for (const href of await article.locator("a").evaluateAll(all=>all.map(a=>a.getAttribute("href")))) {
      if (href.startsWith("#")) assert.equal(await article.locator(href).count(),1,route+href);
      if (href.startsWith("/")) await access(resolve(root,"."+href+(href.endsWith("/")?"index.html":"")));
    }
  }
  await page.goto(base+"/docs/");
  const search=page.getByRole("searchbox");
  await search.waitFor();
  await search.fill("multisite wordpress");
  await main.locator(".docs-index").getByRole("link",{name:/WordPress repairs/}).waitFor();
  assert.equal(await main.locator(".docs-index a").count(),1);
  await search.fill("nothingmatches9999");
  await page.getByRole("button",{name:"Reset search"}).click();
  await page.getByRole("button",{name:"Connections & account",exact:true}).click();
  assert.equal(await main.locator(".docs-index a").count(),3);
  await page.setViewportSize({width:360,height:780});
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.getByRole("heading",{name:"دليل SiteRadar"}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"RTL hub overflows");
  await main.locator(".docs-index").getByRole("link",{name:/Remote MCP/}).click();
  await page.locator(".docs-article h1").waitFor();
  await page.getByRole("link",{name:"All documentation",exact:true}).last().waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Article overflows on mobile");
  console.log("Docs verified: 19 guides, 5 topics, sitemap, links, anchors, search, filtering and mobile RTL.");
} finally {
  await browser?.close();
  await new Promise(ok=>server.close(ok));
}
