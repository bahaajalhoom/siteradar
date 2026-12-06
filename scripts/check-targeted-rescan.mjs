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
  const host = "http://127.0.0.1:" + server.address().port;
  const base = "https://example.test/";
  const affected = [base + "one#fragment", base + "one", base + "two?q=1", "https://unrelated.test/", "http://example.test/plain", base + "comma,path"];
  const check = { title:"Heading checks need review", description:"Fixture", status:"needs_review", severity:"low", category:"aeo", ruleId:"AEO-TEST", ruleVersion:"2.0.0", scope:"url", affectedUrls:affected, eligibleUrls:affected, evidence:[], estimatedEffort:"unknown", confidence:.6, source:"HTML", dedupeKey:"fixture", impact:"content" };
  const audit = { id:"targeted-fixture", projectId:"fixture", name:"Targeted test", url:base, status:"completed", createdAt:"2026-12-06T14:00:00Z",
    config:{url:base,country:"United States",language:"English",device:"Desktop",maxPages:100,keywords:[],authorized:true}, pages:[], findings:[], score:90, scores:[], events:[],
    auditV2:{auditVersion:"2",ruleVersion:"2.0.0",mode:"visible",overall:{score:null,state:"insufficient",availableWeight:0},
      categories:[],checks:[check,{...check,ruleId:"PASS-TEST",title:"A passed check",status:"passed"},{...check,ruleId:"EXTERNAL",title:"Only off-site references",affectedUrls:["https://unrelated.test/"]}],
      crawl:{discovered:0,analyzed:0,eligible:0,coverage:null,limits:{pages:100,depth:null},skipped:[]},
      visibility:{organic:{observations:0,latestAt:null,sources:[]},ai:{observations:0,latestAt:null,sources:[]}},baseline:{score:90,scores:[]}} };
  browser = await chromium.launch();
  const page = await browser.newPage({viewport:{width:1280,height:960}});
  let submissions = 0;
  await page.route("https://api-siteradar.apps.taqat.academy/**", async route => {
    const {pathname} = new URL(route.request().url());
    const headers = {"Access-Control-Allow-Origin":host,"Access-Control-Allow-Credentials":"true"};
    if (route.request().method() === "POST") { submissions++; return route.fulfill({status:400, json:{error:"Unexpected submission"},headers}); }
    const data = pathname === "/api/auth/session" ? {id:"fixture", name:"Fixture User", email:"fixture@example.test"}
      : pathname === "/api/audits" ? [audit] : pathname.startsWith("/api/audits/") ? audit : null;
    return route.fulfill({json:{data},headers});
  });
  await page.goto(host + "/app/audits/" + audit.id + "/issues/");
  await page.getByRole("heading",{name:"Issues and check results",exact:true}).first().waitFor();
  const issue = title => page.locator("details").filter({has:page.locator("summary").getByText(title,{exact:true})}).last();
  await issue("Only off-site references").locator("summary").click();
  assert.equal(await issue("Only off-site references").getByRole("button",{name:"Rescan affected URLs"}).count(),0);
  await page.getByRole("button",{name:/All checks/}).click();
  await issue("A passed check").locator("summary").click();
  assert.equal(await issue("A passed check").getByRole("button",{name:"Rescan affected URLs"}).count(),0);
  await issue("Heading checks need review").locator("summary").click();
  await issue("Heading checks need review").getByRole("button",{name:"Rescan affected URLs"}).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  assert.equal(await dialog.locator('textarea[name="includedUrls"]').inputValue(),base + "one\n" + base + "two?q=1");
  assert.equal(await dialog.locator('input[name="authorized"]').isChecked(),false);
  await dialog.getByRole("button",{name:"Start website audit"}).click();
  assert.equal(submissions,0);
  console.log("Targeted finding rescan passed: safe URLs, review-only entry, and explicit authorization.");
} finally {
  await browser?.close();
  server.close();
}
