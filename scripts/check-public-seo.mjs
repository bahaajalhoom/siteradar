import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const exportDir = resolve(process.argv[2] ?? ".firebase/export");
const get = file => readFileSync(resolve(exportDir, file), "utf8");
const sitemap = get("sitemap.xml");
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc);
assert(pages.length > 4 && new Set(pages).size === pages.length, "Missing or duplicate sitemap entries");
assert(pages.includes("https://siteradar.site/website-audit/"), "Website audit guide missing from sitemap");
for (const loc of pages) {
  const url = new URL(loc);
  assert.equal(url.origin, "https://siteradar.site");
  assert(url.pathname.endsWith("/"), `Redirecting sitemap URL: ${loc}`);
  const html = get(`.${url.pathname}index.html`);
  assert(html.includes(`rel="canonical" href="${loc}"`), `Canonical mismatch: ${loc}`);
  assert(!/<meta name="robots" content="[^"]*\bnoindex\b/.test(html), `Noindex sitemap entry: ${loc}`);
}
const home = get("index.html");
assert(home.includes("What is SiteRadar?") && home.includes('href="/website-audit/"'), "Homepage answer/link missing");
const guide = get("website-audit/index.html");
assert(guide.includes('lang="ar"') && guide.includes("How to audit a website with SiteRadar"), "Guide content not prerendered");
assert(/<meta name="robots" content="noindex, follow"/.test(get("demo/index.html")), "Illustrative demo must not be indexed");
const robots = get("robots.txt");
for (const ua of ["*", "OAI-SearchBot"]) {
  const group = robots.split(/\n\s*\n/).find(block => block.split("\n").includes(`User-Agent: ${ua}`));
  assert(group?.includes("Allow: /") && group.includes("Disallow: /app") &&
    group.includes("Disallow: /api") && group.includes("Disallow: /admin-ahm") &&
    !group.includes("Disallow: /demo"), `Incorrect crawl rules for ${ua}`);
}
console.log(`Public SEO checks passed: ${pages.length} canonical sitemap pages.`);
