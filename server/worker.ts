import robotsParser from "robots-parser";
import { createAuditV2Capture } from "./audit-v2-report.ts";
import { finalizeAuditV2 } from "./audit-v2-run.ts";
import { auditV2SitemapDeclarations } from "./audit-v2-discovery.ts";
import { claimAudit, getAudit, saveAudit, db } from "./db.ts";
import { CrawlRedirectError, safeFetch, validateTarget } from "./safe-fetch.ts";
import { createCrawlLedger } from "../lib/crawl-ledger.ts";
import { normalizeScanUrl, maxCrawlPages, defaultCrawlSeconds, defaultLighthousePages, defaultLighthouseSeconds } from "../lib/crawl-scope.ts";
import { summarizePerformance } from "../lib/performance-summary.ts";
import { analyzeHtml, scoreCategory } from "./checks.ts";
import { collectCrawlInsights, collectSitemapPages } from "./crawl-insights.ts";
import { collectCrawlStructure } from "./crawl-structure.ts";
import { categories, type Audit, type AuditResource } from "../lib/types.ts";
import { observePublicBacklinks } from "./backlink-index.ts";
import { renderedIndexingChanges } from "./rendered-indexing.ts";
import { startAuditBrowser } from "./browser-audit.ts";
import { checkRankings } from "./rankings.ts";
import { saveProject } from "./db.ts";
import {
  acquireWorkerLease,
  renewWorkerLease,
  releaseWorkerLease,
} from "./worker-lease.ts";
for (const file of [".env.local", ".env"]) {
  try {
    process.loadEnvFile(file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT")
      console.error(`Could not load ${file}. Check its format.`);
  }
}
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const lastProgressWrite = new WeakMap<Audit, number>();
const getStatus = db.prepare("SELECT status FROM audits WHERE id=?");
const isCancelled = (id: string) => getStatus.get(id)?.status === "cancelled";
function event(a: Audit, message: string) {
  if (isCancelled(a.id)) a.status = "cancelled";
  const now = Date.now();
  a.events.push({ time: new Date(now).toISOString(), message });
  if (a.events.length > 250) a.events.splice(0, a.events.length - 250);
  if (a.status !== "running" || now - (lastProgressWrite.get(a) ?? 0) >= 1500) {
    saveAudit(a);
    lastProgressWrite.set(a, now);
  }
}
// A single local worker owns jobs; interrupted work fails explicitly rather than remaining stuck.
let ownsLease = false;
async function recoverInterruptedRuns() {
  for (const row of db
    .prepare("SELECT id FROM audits WHERE status='running'")
    .all()) {
    const a = getAudit(String(row.id));
    if (a) {
      a.status = "failed";
      a.error = "Worker restarted during this scan. Run a new scan to retry.";
      saveAudit(a);
    }
  }
}
async function inspectV2Resource(url: string, origin: string, canCrawl: (url:string)=>boolean): Promise<AuditResource> {
  const path = new URL(url).pathname;
  if (!canCrawl(url)) return {path,url,status:0,available:false,contentType:"",content:"Excluded by robots.txt."};
  try {
    const response = await safeFetch(url, origin, 0, canCrawl);
    return {path,url:response.url,status:response.status,available:response.status>=200&&response.status<300,
      contentType:String(response.headers["content-type"] ?? ""),content:response.body};
  } catch {
    return {path,url,status:0,available:false,contentType:"",content:"Fetch unavailable."};
  }
}
async function run(a: Audit) {
  const capture = createAuditV2Capture();
  const v2Resources: AuditResource[] = [];
  let runtime: Awaited<ReturnType<typeof startAuditBrowser>> | undefined;
  try {
    const start = validateTarget(a.url);
    const origin = start.origin;
    const started = Date.now();
    event(a, "Validating public DNS and checking robots.txt");
    const robotsResponse = await safeFetch(`${origin}/robots.txt`, origin);
    if (capture.mode) v2Resources.push({path:"/robots.txt",url:`${origin}/robots.txt`,status:robotsResponse.status,
      available:robotsResponse.status>=200&&robotsResponse.status<300,contentType:String(robotsResponse.headers["content-type"] ?? ""),
      content:robotsResponse.body});
    if (
      robotsResponse.status !== 404 &&
      (robotsResponse.status < 200 || robotsResponse.status >= 300)
    )
      throw new Error(
        `robots.txt returned HTTP ${robotsResponse.status}; scan stopped conservatively.`,
      );
    const robots = robotsParser(
      `${origin}/robots.txt`,
      robotsResponse.status === 404 ? "" : robotsResponse.body,
    );
    event(a, "Opening isolated Chromium for rendered-page checks");
    try {
      runtime = await startAuditBrowser(a.config);
    } catch (e) {
      a.measurementError = `Browser could not start: ${e instanceof Error ? e.message : "Unknown error"}`;
      event(a, a.measurementError);
    }
    const targeted = Boolean(a.config.includeUrls?.length);
    const seeds = a.config.includeUrls?.flatMap(url => normalizeScanUrl(url, origin) ?? []) ?? [];
    const queue = [...new Set(targeted ? seeds : [start.href])];
    const discovered = new Set(queue);
    const ledger = createCrawlLedger();
    queue.forEach(ledger.discover);
    const depthByUrl = new Map(queue.map(url => [url, 0]));
    const depthLimit = targeted ? undefined : a.config.maxDepth;
    let queueHead = 0;
    let attempted = 0;
    let rendered = 0;
    let renderFailures = 0;
    const seen = new Set<string>();
    const analyzedUrls = new Set<string>();
    const limit = Math.min(
      targeted ? queue.length : a.config.maxPages || maxCrawlPages,
      Number(process.env.CRAWLER_MAX_PAGES) || maxCrawlPages,
    );
    const crawlSeconds = Number(process.env.CRAWLER_MAX_SECONDS) || defaultCrawlSeconds;
    const deadline = started + crawlSeconds * 1000;
    const canCrawl = (url: string) => robots.isAllowed(url, "SiteRadar") === true;
    const readSitemap = async (url: string) => {
      if (Date.now() >= deadline || isCancelled(a.id) || !canCrawl(url)) return null;
      const response = await safeFetch(url, origin, 0, canCrawl).catch(() => null);
      return response && response.status >= 200 && response.status < 300 ? response.body : null;
    };
    const sitemapUrl = `${origin}/sitemap.xml`;
    const rootSitemap = !targeted ? await readSitemap(sitemapUrl) : null;
    const sitemap = rootSitemap
      ? await collectSitemapPages([{ url: sitemapUrl, content: rootSitemap }], origin, maxCrawlPages, readSitemap)
      : new Set<string>();
    if (capture.mode) {
      const declared = auditV2SitemapDeclarations(robotsResponse.body).filter(value=>URL.canParse(value) && new URL(value).origin===origin).slice(0,4);
      const targets = [...new Set([sitemapUrl, ...declared, `${origin}/llms.txt`, `${origin}/llms-full.txt`])];
      v2Resources.push(...await Promise.all(targets.map(url=>inspectV2Resource(url,origin,canCrawl))));
    }
    sitemap.forEach(ledger.discover);
    const sitemapQueue = sitemap.values();
    const crawlInsights = collectCrawlInsights(start.href, sitemap);
    const crawlStructure = collectCrawlStructure(start.href);
    while (
      a.pages.length < limit && Date.now() < deadline
    ) {
      if (isCancelled(a.id)) {
        a.status = "cancelled";
        event(a, "Scan cancelled; partial observations preserved.");
        return;
      }
      const target = queue[queueHead] ?? (depthLimit == null ? sitemapQueue.next().value : undefined);
      if (queueHead < queue.length) queueHead++;
      if (!target) break;
      if (seen.has(target)) continue;
      seen.add(target);
      if (!robots.isAllowed(target, "SiteRadar")) {
        ledger.set(target, "robots");
        event(a, `Skipped robots-disallowed URL: ${new URL(target).pathname}`);
        continue;
      }
      attempted++;
      event(a, `Fetching ${new URL(target).pathname}`);
      try {
        const response = await safeFetch(target, origin, 0, canCrawl);
        crawlInsights.recordResponse(target, response);
        crawlStructure.recordResponse(target, response);
        if (!String(response.headers["content-type"]).includes("text/html")) {
          capture.record({url:response.url,status:response.status,html:"",redirectChain:response.redirectChain});
          ledger.set(target, "non_html");
          event(a, "Skipped a non-HTML response.");
          continue;
        }
        if (analyzedUrls.has(response.url)) {
          capture.record({url:response.url,status:response.status,html:"",redirectChain:response.redirectChain});
          ledger.set(target, "checked");
          event(a, `Skipped a URL already analyzed after redirect: ${new URL(response.url).pathname}`);
          continue;
        }
        if (a.config.indexPublicBacklinks && a.pages.length < 1000 && response.status === 200) {
          try {
            const robotsHeader = String(response.headers["x-robots-tag"] ?? "");
            if (!/\b(noindex|nofollow|none)\b/i.test(robotsHeader)) {
              observePublicBacklinks(response.url, response.body, new Date().toISOString());
            }
          } catch (error) {
            console.error("Could not update the public backlink index:", error instanceof Error ? error.name : "UnknownError");
          }
        }
        let html = response.body;
        let renderedPage = false;
        if (runtime) {
          try {
            html = await runtime.render(response.url);
            a.browserRendered = true;
            rendered++;
            renderedPage = true;
            if (response.status >= 200 && response.status < 300) {
              a.findings.push(...renderedIndexingChanges(response.url, response.body, html));
            }
          } catch (e) {
            renderFailures++;
            event(
              a,
              `Rendered check unavailable for this page; using HTML: ${e instanceof Error ? e.message : "Browser error"}`,
            );
          }
        }
        const result = analyzeHtml(html, response.url, response.status, response.headers["x-robots-tag"]);
        capture.record({url:response.url,status:response.status,html,originalHtml:renderedPage?response.body:undefined,
          robotsHeader:response.headers["x-robots-tag"],redirectChain:response.redirectChain});
        result.page.rendered = renderedPage;
        result.page.linkCounts = crawlInsights.recordPage({
          url: result.page.url, indexable: result.page.indexable, links: result.links,
          contentFingerprint: result.contentFingerprint, arabicFingerprint: result.arabicFingerprint,
        });
        analyzedUrls.add(response.url);
        seen.add(response.url);
        crawlStructure.recordPage(result.page, result.links, result.pagination);
        ledger.set(target, "checked");
        ledger.set(response.url, "checked");
        a.pages.push(result.page);
        a.findings.push(...result.findings);
        if (a.pages.length === 1 && !a.config.keywords.length) {
          a.config.keywords = [
            ...new Set(
              [result.page.title.split(/[|—–]/)[0], ...result.page.h1]
                .map((s) => s.trim())
                .filter((s) => s.length >= 3 && s.length <= 120),
            ),
          ].slice(0, 8);
          event(
            a,
            `Saved ${a.config.keywords.length} initial keyword phrases from page content.`,
          );
        }
        if (!targeted) {
          const nextDepth = (depthByUrl.get(target) ?? 0) + 1;
          for (const href of result.links) {
            if (!href.trim() || !URL.canParse(href, response.url)) continue;
            const resolved = normalizeScanUrl(new URL(href, response.url).href, origin);
            if (!resolved) continue;
            const url = new URL(resolved);
            if (url.search || /\.(pdf|zip|png|jpg|webp|svg|mp4)$/i.test(url.pathname)) continue;
            const known = ledger.has(url.href);
            if (!known && ledger.size() >= maxCrawlPages) {
              ledger.markInventoryLimited();
              continue;
            }
            ledger.discover(url.href);
            if (depthLimit != null && nextDepth > depthLimit) continue;
            if (discovered.has(url.href) || seen.has(url.href) || queue.length >= maxCrawlPages) continue;
            discovered.add(url.href);
            depthByUrl.set(url.href, nextDepth);
            queue.push(url.href);
          }
        }
        event(
          a,
          `Analyzed ${a.pages.length} page${a.pages.length === 1 ? "" : "s"}; ${a.findings.length} observations collected.`,
        );
      } catch (e) {
        if (e instanceof CrawlRedirectError) capture.record({url:target,status:e.status,html:"",redirectChain:e.urls});
        ledger.set(target, "request_failed");
        event(
          a,
          `Page unavailable: ${e instanceof Error ? e.message : "Network error"}`,
        );
      }
      await pause(500);
    }
    if (isCancelled(a.id)) {
      a.status = "cancelled";
      event(a, "Scan cancelled; partial observations preserved.");
      return;
    }
    const pendingUrls = ledger.hasPending();
    const end = pendingUrls && a.pages.length >= limit ? "page_limit" :
      pendingUrls && Date.now() >= deadline ? "time_limit" : "exhausted";
    a.crawlCoverage = {
      attempted, rendered, renderFailures, end,
      ...ledger.report(end, depthLimit != null),
    };
    if (!a.pages.length)
      throw new Error(
        "No HTML pages could be analyzed. Review robots.txt, access restrictions, or the URL.",
      );
    const requested = a.config.performancePages ?? 1;
    const maxMeasurements = Math.max(1, Math.min(100, Math.floor(Number(process.env.LIGHTHOUSE_MAX_PAGES) || defaultLighthousePages)));
    const performanceBudget = Math.max(35, Math.min(3600, Number(process.env.LIGHTHOUSE_MAX_SECONDS) || defaultLighthouseSeconds)) * 1000;
    const candidates = [...new Set(a.pages
      .filter(page => page.status >= 200 && page.status < 300 && canCrawl(page.url))
      .map(page => page.url))];
    const selected = candidates.slice(0, Math.min(requested || maxMeasurements, maxMeasurements));
    a.performanceCoverage = { eligible: candidates.length, requested, selected: selected.length, measurements: [] };
    if (runtime) {
      const measurementDeadline = Date.now() + performanceBudget;
      for (const [index, url] of selected.entries()) {
        if (isCancelled(a.id) || Date.now() >= measurementDeadline) break;
        event(a, `Running Lighthouse on page ${index + 1} of ${selected.length}: ${new URL(url).pathname}`);
        try {
          const measured = await runtime.measure(url, index === 0);
          a.performanceCoverage.measurements.push({ url, report: measured.performance });
          if (index === 0) a.performance = measured.performance;
          a.findings.push(...measured.findings);
        } catch (error) {
          const message = error instanceof Error ? error.message : "The browser measurement failed.";
          a.performanceCoverage.measurements.push({ url, error: message });
          if (index === 0) a.measurementError = message;
          event(a, `Measurement unavailable for ${new URL(url).pathname}: ${message}`);
        }
      }
      const measured = a.performanceCoverage.measurements.filter(entry => entry.report).length;
      event(a, `Lighthouse measured ${measured} of ${selected.length} selected pages (${candidates.length} eligible).`);
    }
    if (isCancelled(a.id)) {
      a.status = "cancelled";
      event(a, "Scan cancelled; collected evidence preserved.");
      return;
    }
    if (a.ownerId) {
      saveProject(a.ownerId, a.config);
      event(a, "Checking keyword search-provider connection");
      const ranks = await checkRankings(a.ownerId, a.config);
      a.rankings = ranks ?? [];
      a.rankingStatus = ranks
        ? ranks.length === 0 || ranks.some((r) => !r.error)
          ? "ready"
          : "failed"
        : "not_connected";
      event(
        a,
        ranks
          ? `Recorded ${ranks.length} search queries.`
          : "Keywords saved. Connect SerpApi to measure search positions.",
      );
    }
    const structure = crawlStructure.finish();
    if (a.crawlCoverage) a.crawlCoverage.linkGraphLimited = structure.limited;
    for (const page of a.pages) {
      const { inbound, depth } = structure.linksFor(page.url);
      if (page.linkCounts) page.linkCounts.inbound = inbound;
      page.crawlDepth = depth;
    }
    a.findings.push(...crawlInsights.findings(), ...structure.findings);
    const grouped = new Map<string, (typeof a.findings)[number]>();
    for (const finding of a.findings) {
      const existing = grouped.get(finding.rule);
      if (existing) {
        existing.pages.push(...finding.pages);
        existing.evidence += `\n${finding.pages[0]}: ${finding.evidence}`;
      } else grouped.set(finding.rule, { ...finding });
    }
    a.findings = [...grouped.values()].map(finding => ({ ...finding, pages: [...new Set(finding.pages)] }));
    const severity = ["Critical", "High", "Medium", "Low"];
    a.findings.sort(
      (x, y) => severity.indexOf(x.severity) - severity.indexOf(y.severity),
    );
    const sample = summarizePerformance(a);
    a.scores = categories.map((category) => ({
      category,
      value:
        category === "Performance"
          ? (sample.performance?.mean ?? null)
          : category === "Accessibility" && sample.accessibility
            ? sample.accessibility.mean
            : scoreCategory(a.findings, category, a.pages.length),
      note:
        category === "Performance"
          ? sample.performance
            ? `Lighthouse mean · ${sample.measured} measured pages`
            : "Measurement unavailable · retry scan"
          : category === "Accessibility"
            ? sample.accessibility
              ? `Automated Lighthouse mean · ${sample.measured} measured pages`
              : "HTML checks only · browser unavailable"
            : category === "GEO readiness"
              ? "Content structure only · not AI visibility"
              : a.browserRendered
                ? "Rendered-page observations"
                : "HTML observations",
    }));
    const scores = a.scores.flatMap((s) => (s.value === null ? [] : [s.value]));
    a.score = scores.length
      ? Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length)
      : null;
    a.completedAt = new Date().toISOString();
    if (capture.mode) {
      try { a.auditV2 = await finalizeAuditV2(a,capture,db,{resources:v2Resources,sitemap,pageLimit:limit,crawlSeconds}); }
      catch { event(a,"Audit v2 evidence processing failed; version 1 measurements were preserved."); }
    }
    if (isCancelled(a.id)) return;
    a.status = "completed";
    event(
      a,
      `Report ready. ${a.pages.length} pages, ${a.findings.length} grouped findings. ${a.performance ? "Lighthouse measured." : "Performance needs retry."}`,
    );
  } catch (e) {
    a.status = "failed";
    a.error = e instanceof Error ? e.message : "The scan failed.";
    if (capture.mode) {
      try { a.auditV2 = await finalizeAuditV2(a,capture,db,{resources:v2Resources}); }
      catch { /* Preserve the original scan failure. */ }
    }
    event(a, a.error);
  } finally {
    await runtime?.close().catch(() => {});
  }
}
console.log("SiteRadar local worker ready");
let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
});
process.on("SIGTERM", () => {
  stopping = true;
});
const heartbeat = setInterval(() => {
  if (ownsLease) renewWorkerLease();
}, 10000);
while (!stopping) {
  if (!ownsLease) {
    ownsLease = acquireWorkerLease();
    if (!ownsLease) {
      await pause(3000);
      continue;
    }
    await recoverInterruptedRuns();
    console.log("Worker lease acquired. Processing saved queue.");
  }
  const a = claimAudit();
  if (a) await run(a);
  else await pause(1000);
}
clearInterval(heartbeat);
if (ownsLease) releaseWorkerLease();
db.close();
