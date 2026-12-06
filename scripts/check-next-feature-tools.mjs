import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(".firebase/export");
const mime = { js: "text/javascript", css: "text/css", json: "application/json", html: "text/html", svg: "image/svg+xml" };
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
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(base + "/visual-compare/");
  const pngs=await page.evaluate(()=>{
    const canvas=document.createElement("canvas");canvas.width=2;canvas.height=2;const ctx=canvas.getContext("2d");
    ctx.fillStyle="white";ctx.fillRect(0,0,2,2);const before=canvas.toDataURL().split(",")[1];
    ctx.fillStyle="black";ctx.fillRect(0,0,1,1);return [before,canvas.toDataURL().split(",")[1]];
  });
  await page.getByLabel("Before screenshot",{exact:true}).setInputFiles({name:"before.png",mimeType:"image/png",buffer:Buffer.from(pngs[0],"base64")});
  await page.getByLabel("After screenshot",{exact:true}).setInputFiles({name:"after.png",mimeType:"image/png",buffer:Buffer.from(pngs[1],"base64")});
  await page.getByRole("button",{name:"Compare screenshots"}).click();
  await page.getByText("1 of 4 pixels changed (25.00%).",{exact:true}).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Visual Comparison overflows at mobile width");
  await page.goto(base + "/topic-coverage/");
  await page.getByLabel("Topic inventory").fill("Audit | HTTP status | covered | https://example.test/docs\nAudit | Canonical | covered");
  await page.getByRole("button",{name:"Analyze topic coverage"}).click();
  await page.getByText(/Audit.*1 covered.*1 partial/).waitFor();
  await page.getByText(/Audit.*1 covered.*1 partial/).click();
  await page.getByRole("link",{name:"https://example.test/docs"}).waitFor();
  await page.goto(base + "/local-seo/");
  await page.getByRole("heading",{name:"Local SEO Listing Review"}).waitFor();
  await page.getByLabel("Official name").fill("Example Business");
  await page.getByLabel("Official address").fill("Main Road");
  await page.getByLabel("Official phone").fill("+972 555 0123");
  await page.getByLabel("Listing rows").fill("Directory A | example business | Main Road | +٩٧٢-٥٥٥-٠١٢٣\n Directory B | Example business | | 05550123");
  await page.getByRole("button",{name:"Compare business listings"}).click();
  const a=page.getByRole("row").filter({hasText:"Directory A"}),b=page.getByRole("row").filter({hasText:"Directory B"});
  await a.getByText("match",{exact:true}).first().waitFor();
  assert.equal(await a.getByText("match",{exact:true}).count(),3);
  await b.getByText("unverified",{exact:true}).waitFor();
  await b.getByText("different",{exact:true}).waitFor();
  await page.goto(base + "/report-api/");
  await page.getByRole("heading",{name:"SiteRadar Report API"}).waitFor();
  await page.getByText(/api-siteradar\.apps\.taqat\.academy/).first().waitFor();
  console.log("Screenshot pixel measurement, topic coverage with evidence, mobile, and report API guide passed.");
} finally { await browser?.close(); server.close(); }
