import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root=resolve(".firebase/export");
const mime={js:"text/javascript",css:"text/css",html:"text/html",woff2:"font/woff2",svg:"image/svg+xml"};
const server=createServer(async(req,res)=>{
  try {
    const path=new URL(req.url,"http://localhost").pathname;
    const file=resolve(root,"."+(path.endsWith("/")?path+"index.html":path));
    if (!file.startsWith(root+"/")) return res.writeHead(400).end();
    const body=await readFile(file);
    res.writeHead(200,{"Content-Type":mime[file.split(".").at(-1)]??"application/octet-stream"}).end(body);
  } catch {res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const origin="http://127.0.0.1:"+server.address().port;
let browser;
try {
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:360,height:760}});
  page.setDefaultTimeout(8_000);
  let mode="healthy";
  let probes=0;
  const external=[];
  await page.route("**/*",async route=>{
    const request=route.request();
    const url=new URL(request.url());
    if(url.origin===origin) return route.continue();
    external.push(url.pathname);
    if (url.pathname!=="/health") return route.abort();
    probes++;
    assert.equal(request.method(),"GET");
    assert.equal(await request.headerValue("cookie"),null);
    assert.equal(await request.headerValue("authorization"),null);
    assert.equal(await request.headerValue("referer"),null);
    if (mode==="blocked") return route.abort();
    if (mode==="error") return route.fulfill({status:503,headers:{"access-control-allow-origin":origin},json:{}});
    if (mode==="unexpected") return route.fulfill({headers:{"access-control-allow-origin":origin},body:"<html>Proxy</html>"});
    return route.fulfill({headers:{"access-control-allow-origin":origin},json:{ok:true,service:"api_siteradar"}});
  });
  await page.goto(origin+"/status/");
  const result=page.getByRole("status");
  await result.getByText("API responded",{exact:true}).waitFor();
  assert.match(await result.locator("time").getAttribute("datetime"),/^\d{4}-\d{2}-\d{2}T.*Z$/);
  await page.getByText("No uptime history or SLA is measured.",{exact:false}).waitFor();
  assert.equal(probes,1);
  const rerun=page.getByRole("button",{name:"Check again",exact:true});
  mode="error";
  await rerun.click();
  await result.getByText("API returned an HTTP error (HTTP 503)",{exact:true}).waitFor();
  mode="unexpected";
  await rerun.click();
  await result.getByText("Unexpected health response",{exact:true}).waitFor();
  mode="blocked";
  await rerun.click();
  await result.getByText("Could not check from this browser",{exact:true}).waitFor();
  await result.getByText("This does not prove a widespread outage.",{exact:false}).waitFor();
  assert.deepEqual(external,["/health","/health","/health","/health"]);
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.getByRole("heading",{name:"حالة الخدمة",exact:true}).waitFor();
  assert.equal(await page.locator("html").getAttribute("dir"),"rtl");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Mobile status page overflows");
  console.log("Service status passed: success, HTTP error, unexpected response, network block, no auth requests, mobile RTL.");
} finally {
  await browser?.close();
  server.close();
}
