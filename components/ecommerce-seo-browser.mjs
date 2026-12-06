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
  let sampleLeaks = 0;
  await page.route("**/*", route => {
    const request = route.request();
    if (request.url().includes("ecom-offline.example") || (request.postData() ?? "").includes("PRIVATE-SAMPLE")) ++sampleLeaks;
    return request.url().startsWith(base+"/") ? route.continue() : route.abort();
  });
  await page.goto(base+"/ecommerce-seo/");
  await page.getByRole("heading",{name:"Product JSON-LD Review"}).waitFor();
  await page.getByRole("button",{name:"Load example"}).click();
  await page.getByRole("button",{name:"Review markup"}).click();
  await page.getByText("$.offers.price",{exact:true}).waitFor();
  await page.getByText("1 products reviewed · 1 linked offers",{exact:true}).waitFor();
  await page.getByLabel("Product JSON-LD source",{exact:true}).fill(JSON.stringify({
    "@context":"https://ecom-offline.example/context","@type":"Product",name:"PRIVATE-SAMPLE",
    "offers":{"@id":"https://ecom-offline.example/offer"},
  }));
  await page.getByRole("button",{name:"Review markup"}).click();
  await page.getByText("Offer reference is missing, ambiguous, or outside the pasted data.").waitFor();
  assert.equal(sampleLeaks,0);
  await page.getByRole("button",{name:"التبديل إلى العربية"}).click();
  await page.getByRole("heading",{name:"فحص JSON-LD للمنتجات"}).waitFor();
  assert.equal(await page.getByRole("main").getAttribute("dir"),"rtl");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  console.log("E-commerce SEO passed: JSON evidence, no remote reference fetch, Arabic and mobile.");
} finally {
  await browser?.close();
  server.close();
}
