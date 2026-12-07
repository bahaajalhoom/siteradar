import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";

const root = resolve(".firebase/export");
const types = {html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",woff2:"font/woff2"};
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = resolve(root, "." + (path.startsWith("/app/") ? "/app/index.html" : path));
    if (!file.startsWith(root + "/")) return res.writeHead(400).end();
    const body = await readFile(file);
    res.writeHead(200, {"Content-Type":types[file.split(".").at(-1)] ?? "application/octet-stream"}).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  const host="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:860}});
  let submissions=[];
  await page.route("https://api-siteradar.apps.taqat.academy/**",async route=>{
    const {pathname}=new URL(route.request().url());
    const headers={"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"};
    if(route.request().method()==="POST"&&pathname==="/api/audits") {
      submissions.push(route.request().postDataJSON());
      return route.fulfill({status:400,json:{error:"Fixture only; no scan started."},headers});
    }
    return route.fulfill({json:{data:pathname==="/api/auth/session"?{id:"fixture",name:"Fixture User",email:"fixture@example.test"}:pathname==="/api/audits"?[]:{}},headers});
  });
  await page.goto(host+"/app/");
  await page.getByRole("button",{name:"Add your first website",exact:true}).click();
  const dialog=page.getByRole("dialog");
  const run=dialog.getByRole("button",{name:"Start website audit",exact:true});
  await dialog.getByRole("heading",{name:"Set up your website audit",exact:true}).waitFor();
  if(process.env.SCAN_PREVIEW) await dialog.screenshot({animations:"disabled",path:"/tmp/siteradar-scan-desktop.png"});
  assert(await dialog.locator('[name="device"][value="Mobile"]').isChecked());
  assert(await dialog.locator('[name="maxPages"]').isHidden());
  assert(await dialog.locator('[name="keywords"]').isHidden());
  await dialog.locator('[name="url"]').fill("example.test");
  await run.click();
  await page.waitForTimeout(150);
  assert.equal(submissions.length,0,"Permission required");
  await dialog.locator('[name="authorized"]').check();
  await run.click();
  await dialog.getByText("Fixture only; no scan started.",{exact:true}).waitFor();
  assert.deepEqual(submissions[0],{url:"https://example.test",country:"United States",language:"English",device:"Mobile",maxPages:5,performancePages:1,indexPublicBacklinks:false,keywords:[],authorized:true});
  await page.setViewportSize({width:360,height:680});
  await dialog.getByText("Crawl & performance",{exact:true}).click();
  await dialog.locator('[name="maxPages"]').fill("42");
  await dialog.locator('[name="maxDepth"]').fill("3");
  await dialog.locator('[name="performancePages"]').selectOption("10");
  await dialog.getByText("Scan specific URLs",{exact:true}).click();
  await dialog.locator('input[type=file]').setInputFiles({name:"pages.csv",mimeType:"text/csv",buffer:Buffer.from("Url,Label\nhttps://example.test/guide,Guide")});
  await page.waitForFunction(()=>document.querySelector('textarea[name="includedUrls"]')?.value.includes("example.test/guide"));
  await dialog.getByText("Keywords & city",{exact:true}).click();
  await dialog.locator('[name="city"]').fill("London");
  await dialog.locator('[name="keywords"]').fill("site speed, website audit");
  await dialog.getByText("Desktop",{exact:true}).click();
  await dialog.locator('[name="country"]').selectOption("United Kingdom");
  const box=await run.boundingBox();
  assert(box&&box.y>=0&&box.y+box.height<=680,"Mobile submit remains within viewport.");
  assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Dialog has no horizontal overflow.");
  await run.click();
  await dialog.getByText("Fixture only; no scan started.",{exact:true}).waitFor();
  assert.equal(submissions.length,2);
  assert.deepEqual(submissions[1].includeUrls,["https://example.test/guide"]);
  assert.equal(submissions[1].maxDepth,undefined);
  assert.equal(submissions[1].maxPages,42);
  assert.equal(submissions[1].performancePages,10);
  assert.equal(submissions[1].device,"Desktop");
  assert.equal(submissions[1].city,"London");
  assert.deepEqual(submissions[1].keywords,["site speed","website audit"]);
  assert.equal(submissions[1].country,"United Kingdom");
  await dialog.getByRole("button",{name:"Close",exact:true}).click();
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.locator("main .workspace-empty button").click();
  await dialog.getByRole("heading",{name:"جهّز فحص موقعك",exact:true}).waitFor();
  assert.equal(await dialog.getAttribute("dir"),"rtl");
  if(process.env.SCAN_PREVIEW) await dialog.screenshot({animations:"disabled",path:"/tmp/siteradar-scan-mobile-ar.png"});
  assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"Arabic dialog has no horizontal overflow.");
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"hidden"});
  console.log("Scan setup passed: permission, unchanged defaults, advanced submission, and mobile Arabic.");
} finally {await browser?.close();server.close();}
