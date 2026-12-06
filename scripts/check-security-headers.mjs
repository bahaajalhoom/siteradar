import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "playwright";

const root = resolve(".firebase/export");
const mime = { html: "text/html", css: "text/css", js: "text/javascript", svg: "image/svg+xml" };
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
const marker = "never-show-this-sensitive-value";
const privatePath = "never-request-this-private-path";
const sessionUrl = "https://api-siteradar.apps.taqat.academy/api/auth/session";
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 320, height: 780 } });
  const submissions = [];
  await page.route(sessionUrl, route => route.fulfill({
    json: { data: null },
    headers: { "Access-Control-Allow-Origin": base, "Access-Control-Allow-Credentials": "true" },
  }));
  await page.goto(base + "/security-check/");
  // Next.js may prefetch the public shell's paths as the page hydrates.
  // A same-origin prefetch is unrelated unless it carries our input marker.
  page.on("request", request => {
    const url = new URL(request.url());
    const payload = [url.href, request.postData() ?? "", ...Object.values(request.headers())];
    const carriesPastedData = payload.some(part => part.includes(marker) || part.includes(privatePath));
    const ordinaryShellSession = request.url() === sessionUrl && request.method() === "GET" && request.postData() === null;
    if (carriesPastedData || (url.origin !== base && !ordinaryShellSession)) {
      submissions.push({ method: request.method(), origin: url.origin, pathname: url.pathname });
    }
  });
  await page.getByLabel("Response scheme").selectOption("https");
  const field = page.getByRole("textbox", { name: "HTTP response headers" });
  await field.fill("HTTP/2 200\nStrict-Transport-Security: max-age=31536000\nX-Content-Type-Options: nosniff\nSet-Cookie: token=" + marker + "; SameSite=None\nLocation: https://example.test/" + privatePath);
  await page.getByRole("button", {name:"Review pasted headers"}).click();
  await page.getByRole("heading", {name:"Response evidence"}).waitFor();
  await page.getByText("4 header lines examined · HTTP 200.").waitFor();
  await page.getByText(/1 with SameSite=None but no Secure/).waitFor();
  assert.equal(await field.inputValue(), "");
  assert(!await page.locator("body").innerText().then(text => text.includes(marker) || text.includes(privatePath)));
  assert.deepEqual(submissions, []);
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.reload();
  assert.equal(await page.getByRole("heading", {name:"Response evidence"}).count(), 0);
  assert.equal(await field.inputValue(), "");
  console.log("Passive response headers: review, no sensitive disclosure or request, reset, and mobile layout.");
} finally { await browser?.close(); server.close(); }
