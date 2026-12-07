import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {chromium} from "playwright";

const root=resolve(".firebase/export");
const mime={html:"text/html",js:"text/javascript",css:"text/css",woff2:"font/woff2"};
const server=createServer(async(req,res)=>{
  try {
    const path=new URL(req.url,"http://localhost").pathname;
    const file=resolve(root,"."+(path.startsWith("/app/")?"/app/index.html":path));
    if (!file.startsWith(root+"/")) return res.writeHead(400).end();
    const body=await readFile(file);
    res.writeHead(200,{"Content-Type":mime[file.split(".").at(-1)]??"application/octet-stream"}).end(body);
  } catch {res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
let browser;
try {
  const host="http://127.0.0.1:"+server.address().port;
  const base="https://example.test/";
  const audit={id:"fixture-audit",projectId:"fixture",name:"Uptime fixture",url:base,status:"completed",createdAt:"2026-12-07T11:00:00Z",pages:[],findings:[],score:85,scores:[],events:[],
    config:{url:base,country:"United States",language:"English",device:"Desktop",maxPages:100,keywords:[],authorized:true}};
  const samples=Array.from({length:9},(_,index)=>({at:new Date(Date.parse("2026-12-07T11:00:00Z")-index*900000).toISOString(),
    outcome:index===0?"timeout":index===1?"http_error":"up",httpStatus:index===0?null:index===1?503:200,durationMs:index===0?12000:420}));
  const empty={enabled:false,minutes:null,nextAt:null,samples:[]};
  let schedule=empty;
  let availability=503;
  const mutations=[];
  browser=await chromium.launch();
  const page=await browser.newPage({viewport:{width:1280,height:900}});
  page.setDefaultTimeout(6500);
  await page.route("https://api-siteradar.apps.taqat.academy/**",async route=>{
    const {pathname}=new URL(route.request().url());
    const method=route.request().method();
    const headers={"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"GET, POST, OPTIONS"};
    if(method==="OPTIONS") return route.fulfill({status:204,headers});
    if(pathname==="/api/projects/fixture/uptime") {
      if (availability!==200) return route.fulfill({status:availability,json:{error:"Disabled"},headers});
      if(method==="POST") {
        const body=route.request().postDataJSON();
        mutations.push(body);
        schedule=body.enabled?{enabled:true,minutes:body.minutes,nextAt:"2026-12-07T12:30:00Z",samples}
          :{enabled:false,minutes:schedule.minutes,nextAt:null,samples:schedule.samples};
      }
      return route.fulfill({json:{data:schedule},headers});
    }
    const data=pathname==="/api/auth/session"?{id:"fixture-user",name:"Fixture",email:"fixture@example.test"}:pathname==="/api/audits"?[audit]
      :pathname.startsWith("/api/audits/")?audit:pathname==="/api/projects/fixture/monitoring"?{days:0,nextAt:null}:null;
    return route.fulfill({json:{data},headers});
  });
  await page.goto(host+"/app/projects/fixture/settings/");
  const monitor=page.getByRole("region",{name:"Homepage uptime monitoring",exact:true});
  await monitor.getByText("Uptime monitoring is unavailable on this deployment.",{exact:false}).waitFor();
  assert.equal(await monitor.getByRole("button",{name:"Enable uptime checks"}).count(),0);
  assert.equal(await monitor.getByText("Observed check history").count(),0);
  assert.deepEqual(mutations,[]);
  availability=200;
  await monitor.getByRole("button",{name:"Refresh status"}).click();
  await monitor.getByText("No checks yet",{exact:true}).waitFor();
  const enable=monitor.getByRole("button",{name:"Enable uptime checks"});
  assert.equal(await enable.isDisabled(),true);
  await monitor.getByLabel("Check interval").selectOption("15");
  assert.equal(await enable.isDisabled(),true);
  await monitor.getByRole("checkbox").check();
  await enable.click();
  await monitor.getByText("Next scheduled check",{exact:true}).waitFor();
  assert.deepEqual(mutations,[{enabled:true,consent:true,minutes:15}]);
  await monitor.getByText("Timed out",{exact:true}).first().waitFor();
  await monitor.getByText("HTTP response outside 2xx",{exact:true}).waitFor();
  await monitor.getByText("Older checks",{exact:true}).click();
  await monitor.getByRole("table").nth(1).waitFor();
  await monitor.getByRole("button",{name:"Turn off uptime checks"}).click();
  await monitor.getByText("Off",{exact:true}).waitFor();
  assert.deepEqual(mutations,[{enabled:true,consent:true,minutes:15},{enabled:false}]);
  await monitor.getByText("Observed check history",{exact:true}).waitFor();
  assert.equal(await enable.isDisabled(),true);
  await page.getByRole("button",{name:"التبديل إلى العربية"}).first().click();
  const arabic=page.getByRole("region",{name:"مراقبة توفر الصفحة الرئيسية",exact:true});
  await arabic.waitFor();
  await page.setViewportSize({width:390,height:844});
  assert.equal(await arabic.getAttribute("dir"),"rtl");
  const layout=await page.evaluate(()=>({vw:innerWidth,doc:document.documentElement.scrollWidth,
    max:[...document.querySelectorAll("main *, aside *, body > *")].map(node=>({tag:node.tagName,className:String(node.className),x:Math.round(node.getBoundingClientRect().x),w:Math.round(node.getBoundingClientRect().width)}))
      .filter(node=>node.x<0||node.x+node.w>innerWidth+1).slice(0,25)}));
  assert(layout.doc<=layout.vw+1,JSON.stringify(layout));
  console.log("Project uptime passed: unavailable state, explicit opt-in, scoped payload, observed history, disable, and mobile Arabic.");
} finally {
  await browser?.close();
  server.close();
}
