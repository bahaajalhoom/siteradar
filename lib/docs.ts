export const docs = [
  {
    slug: "audit-v2",
    title: "Audit v2 methodology",
    description: "Read the score, audit coverage, evidence and limits of a versioned SiteRadar scan.",
    sections: [
      { title: "Open a versioned report", body: "For new scans on a deployment with Audit v2 enabled in visible mode, open Overview or Issues. Choose Audit v2 or Original audit in the report. Fix prompt uses the selected report version and includes available Search Console evidence. Older reports remain available with their original scores." },
      { title: "How scores are calculated", body: "Technical SEO and Content and Intent each carry 25%. On-page SEO and Performance and UX each carry 15%. AEO and GEO each carry 10%. Available sections are reweighted. Below 50% available weight, the overall score is withheld. AIO citation quality and external visibility are reported independently. Per-rule issues are deduplicated and weighted by severity, confidence and the share of eligible pages affected. A site-level issue is counted once." },
      { title: "Coverage and evidence", body: "The crawl inventory describes discovered URLs. It cannot establish the total size of a site. Review skipped URLs, scan limits, source, confidence and unknown rules before comparing results. Provisional scores describe the available sample. Use Issues to filter by category, severity, status, scope, confidence, affected URL or rule ID." },
      { title: "Content, answers and citations", body: "HTML evidence and model-assisted suggestions carry distinct evidence states. Review model suggestions against their excerpt and check cited sources before editing. A heading, JSON-LD type, nearby text or a discovery file cannot establish content quality or AI visibility. llms.txt and llms-full.txt are optional." },
      { title: "Performance and visibility", body: "Lighthouse reports are lab observations for the selected device. When configured, the Chrome UX Report adds origin-level LCP, INP and CLS percentiles for the selected device and collection window. Missing browser or field data stay unmeasured. Organic and AI visibility depend on saved observations and available source metadata. Use Google Search Console for property data and Keywords for saved organic rankings. A citation from a search snapshot applies to that query and time." },
      { title: "Local rollout", body: "Set AUDIT_V2_MODE to shadow to save v2 results alongside v1, or visible to display the new report and allow switching to v1. Leave the option unset to create v1-only scans. Each new run records its audit and rule versions. Optional bounded model review requires AUDIT_V2_SEMANTIC=1 and a configured Ollama endpoint and model. An optional AUDIT_V2_CRUX_API_KEY enables field data requests. Inspect comparable snapshots before changing the rollout setting." },
    ],
  },
  {
    slug: "aeo-aio",
    title: "AEO & AIO",
    description: "Review answer readiness and distinguish it from observed search citations.",
    sections: [
      {
        title: "Open the checks",
        body: "Run a new audit, open Issues, then select AEO or AIO. Open a finding to see the affected URLs, evidence, and suggested action. Use Fix prompt to copy a single repair brief. Older scans do not gain new observations retroactively.",
      },
      {
        title: "AEO: answer readiness",
        body: "SiteRadar looks for nearby answer text after question headings, including expandable FAQ sections. A button or standalone link is not an answer. Review whether the text addresses the question directly; the check does not verify relevance or accuracy.",
      },
      {
        title: "AIO: sources and snippet eligibility",
        body: "SiteRadar reviews detectable quotation attribution and flags Google snippet opt-outs such as nosnippet and max-snippet:0. Verify the source and preserve intentional opt-outs. A clean audit is not a guarantee of a citation or an AI Overview.",
      },
      {
        title: "Observed Google answer sources",
        body: "If a search snapshot includes Google Answer Box or AI Overview sources, Issues shows the matched site links with the query, time, market, language and device. This is separate from the page audit and requires a configured search integration that returns answer sources. Not measured, no sources returned, and no site match in returned sources are different states. The page checks work without a provider.",
      },
    ],
  },
  {
    slug: "getting-started",
    title: "Getting started",
    description: "From a saved website to your first useful report.",
    sections: [
      {
        title: "Create your workspace",
        body: "Create a free account with your name, email, and a password of at least 10 characters. Sign in at /sign-in. Your session persists so you do not need to sign in for every visit.",
      },
      {
        title: "Your own workspace",
        body: "Your account keeps your projects and audit reports together. Sign in with the same account to return to your saved work.",
      },
      {
        title: "Run your first audit",
        body: "Choose New website, enter the canonical HTTPS URL, and set your country, language, device, and crawl scope. Add keywords or let SiteRadar suggest phrases from your actual page titles and headings. Confirm permission and start the audit.",
      },
      {
        title: "Continue where you left off",
        body: "Your latest project opens automatically. Use Run again to repeat the saved configuration, or Scan settings to change it. Project switching shows the latest scan for each website; Audit history keeps previous runs.",
      },
    ],
  },
  {
    slug: "projects-and-audits",
    title: "Projects & repeat audits",
    description: "Save the setup once. Keep the evidence over time.",
    sections: [
      {
        title: "What a project remembers",
        body: "A project stores its website origin and latest scan configuration: target market, language, device, crawl scope, Lighthouse coverage, backlink contribution preference, and keywords. Each audit is a separate timestamped snapshot. Targeted scans preserve existing project-wide crawl and scheduling settings.",
      },
      {
        title: "Run again",
        body: "The Run again action queues a new audit using the current project configuration. No URL entry is required. If a scan is already running for that project, SiteRadar opens that scan instead of creating a duplicate.",
      },
      {
        title: "Scope and cancellation",
        body: "Only authorized public HTTPS pages are crawled. Robots.txt is respected and off-origin navigation is blocked. All discoverable pages is bounded by the worker time, page and sitemap limits. Open Crawl coverage in Overview to see the portion of discovered URLs checked, attempted URLs, rendered pages, and why entries were skipped. The inventory combines URLs observed through crawl links or the sitemap, or the submitted list in targeted mode. It shows up to 30 example URLs per skip reason. A percentage describes that inventory only. Cancel stops additional work and preserves collected observations. An in-flight browser check may take a moment to close.",
      },
      {
        title: "Targeted scans and worker ceilings",
        body: "Open a Page and choose Scan this URL, or paste and import a TXT or first-column CSV list from Scan settings. Targeted scans accept up to 200 same-origin HTTPS URLs and use that list. Whole-site scans can set a page limit up to 10,000 and a click-depth limit from 0 to 100. A depth limit only follows links with known depth from the start. Default worker budgets are 10,000 HTML pages or 300 seconds for crawling, and 25 Lighthouse pages or 240 seconds for measurement. The worker checks budgets between requests and measurements. Operators can lower caps and change time budgets.",
      },
      {
        title: "Crawl link and content evidence",
        body: "Pages shows counts of distinct internal and external link destinations. Issues reports internal links to observed 404 or 410 responses, redirect chains, identical main text, and fetched pages listed in a URL sitemap with no inbound link observed. A sitemap index is followed up to two levels and up to 24 same-origin child sitemap reads within the crawl budget. Findings cover the pages collected within the crawl limits. External link destinations are counted from the page HTML. For pages successfully rendered in Chromium, SiteRadar compares noindex and canonical in the served and rendered document heads. Arabic duplicate review can group main text that differs only in diacritics or elongation.",
      },
      {
        title: "Internal links, depth, and pagination",
        body: "Pages lists inbound pages and the shortest observed click depth from the scan start. Redirect aliases resolve to the same destination, and repeated links on one source count once. A dash means the page was not reachable from the start in the observed graph or the report predates this measurement. The graph stops retaining new edges at 250,000. The table shows 50 pages at a time.",
      },
      {
        title: "Metadata and indexing consistency",
        body: "The crawler reports repeated titles and descriptions across fetched indexable pages, and flags canonical targets that were observed redirecting, returning 404 or 410, or declaring noindex. Indexability includes applicable meta directives and X-Robots-Tag response headers. Pagination checks inspect declared rel next and prev links using already-observed responses. A warning requests a review of the series and is not a Google ranking signal.",
      },
      {
        title: "Unlimited Free",
        body: "Free includes unlimited projects, scans, saved keywords and reports. Crawl time and resource safeguards apply to keep the service available.",
      },
    ],
  },
  {
    slug: "measurements",
    title: "Scores & performance",
    description: "Understand what was measured, where, and how.",
    sections: [
      {
        title: "Audit score",
        body: "The audit score is the mean of available category scores. SEO and technical checks use the fetched or rendered pages; content readiness uses structural rules. New Performance and Accessibility scores use the arithmetic mean of successful Lighthouse page measurements. Performance also shows the median, the lowest ten page scores, and URL-based groups for home, products, articles, categories, and other pages. Existing saved scores keep their original calculation. Missing sources are excluded and disclosed. For rule-based categories, finding weights are 25 for Critical, 14 for High, 7 for Medium and 3 for Low. Penalties are normalized against the number of pages checked. Some site-wide rules apply to the entire crawl. The resulting score measures audit checks rather than search rank.",
      },
      {
        title: "Real lab performance",
        body: "Set Lighthouse coverage in Scan settings. The worker measures successful pages in crawl order with the chosen mobile or desktop profile. Performance shows eligible, selected, measured and unavailable URLs. All eligible is subject to the worker page and time limits. The report includes lab scores, LCP, TBT, CLS, FCP and Speed Index where applicable. Lab TBT is different from field INP.",
      },
      {
        title: "Accessibility",
        body: "axe checks the first page selected for lab measurement when Chromium is available. The accessibility score averages the successful Lighthouse accessibility results. Both can find real issues; neither proves complete WCAG compliance. Keyboard, reading order, content quality, and assistive-technology behavior may need human review.",
      },
      {
        title: "Comparing scans",
        body: "The chart uses real completed audit snapshots for the same website and device. One scan is shown as one observed point. Repeated scans build a timeline. Changing device or measurement coverage can affect comparability.",
      },
      {
        title: "Content readiness versus AI visibility",
        body: "GEO readiness checks content organization and structured entities. In Issues, AEO looks for nearby answer-shaped text after question headings. AIO checks quotation attribution and Google snippet opt-outs in HTML and response headers. Review whether an opt-out is intentional before changing it. These checks do not verify answer relevance, source accuracy, or placement. Optional SerpApi tracking also shows separate Google answer box and AI Overview observations with query, time, market and device. Missing sources or search features are not proof of absence. Deferred AI Overview requests are off by default; operators can enable SERPAPI_AI_OVERVIEW_FOLLOWUP=true to allow up to two extra requests per tracking run, using only the connected personal key. These requests can consume provider credits. Run a fresh audit to collect new evidence.",
      },
    ],
  },
  {
    slug: "search-rankings",
    title: "Keywords & search rankings",
    description: "No absolute ranks. Every observation has a context.",
    sections: [
      {
        title: "Save your keywords",
        body: "Open Scan settings to edit keywords, then run the audit. Without manually entered keywords, SiteRadar extracts initial phrases from the actual page title and headings. Review these suggestions; they are not keyword-volume research.",
      },
      {
        title: "Check your Google visibility",
        body: "Open Keywords and choose Search on Google to check a phrase in your browser. SiteRadar measures positions automatically when a shared search service is configured, or you can connect your own provider account under Integrations.",
      },
      {
        title: "What is recorded",
        body: "Every query records its phrase, country, language, device, provider, timestamp, returned organic results, and matching domain. Average position uses only successful matching observations. “Not in returned results” only refers to the actual observed result depth.",
      },
      {
        title: "When no provider is connected",
        body: "Saved keywords stay visible with direct Google search links. Browser results depend on your search settings and location. A score of 100 in the SEO audit is possible even when the site is absent from the first 30 results for a keyword.",
      },
      {
        title: "Provider costs and limits",
        body: "Automatic checks can request up to three pages per keyword and record up to 30 organic positions. Shared service checks cover up to four saved keywords per audit. Your optional SerpApi integration uses your provider credits. When results require all three requests, that can consume up to three searches per keyword. Review your provider’s current prices. Partial checks show their actual depth.",
      },
      {
        title: "Keyword research and imported metrics",
        body: "Keyword Research explores the saved search records of an audit. Related phrases and questions, topic groups, intent signals and possible page overlap are derived from observations and text rules. Import a metrics CSV to add supplied search volume, CPC, difficulty, and monthly values. A recurring peak flags a month at least 25% above its year's average in both of the two latest full consecutive years. Imported values retain the filename as their source. Missing provider metrics remain unavailable. The import stays in the browser until you leave the view.",
      },
      {
        title: "Search competitors",
        body: "Competitors are grouped from the domains returned for the same queries. The comparison shows shared-query appearances and average observed result position. It does not invent competitor SEO scores or claim to know why Google ranked a page.",
      },
      {
        title: "Compare search snapshots",
        body: "Keywords shows position changes from the previous comparable audit and lists distinct pages from your site that appeared for the same query. Competitors shows keyword gaps from saved organic observations and groups rival URLs that outranked your site for multiple queries in a matching search context. Review those pages for content and intent opportunities. Coverage reflects your configured queries and returned results. Traffic and search volume are not inferred.",
      },
      {
        title: "Scheduled monitoring and location",
        body: "Choose a daily, seven-day, or 30-day audit schedule in Project settings in the project sidebar. Scheduled keyword reports consume your connected SerpApi credits when a personal key is saved. Choose an optional city under Scan settings. The audit compares observed status, meta tags, noindex, and ranking changes and links to the comparison from workspace activity.",
      },
      {
        title: "SiteRadar backlink index",
        body: "In Scan settings, choose whether to contribute links found in the public HTML of your authorized site. In Competitors, the project index shows recorded outbound links from contributing sites that point to the project, including anchor text, link attributes and first and last seen dates. A link is marked absent only after a later eligible observation of its source. Query-string URLs and noindex or nofollow pages are excluded. Coverage depends on participation and rescans. Domain authority and link toxicity require separate evidence.",
      },
      {
        title: "Common Crawl backlink history",
        body: "Competitors also shows backlink captures from imported Common Crawl WAT files. It lists historical referring hosts, links and capture dates, and can compare your project with up to three domains from saved search results. Its coverage depends on the supplied archive files. Operators can run node scripts/import-archive-backlinks.ts --target example.com /path/to/segment.warc.wat.gz from the API repository with Node 24 and the API's DATA_DIR. Repeat --target for rival domains. Importing the same segment again preserves the original counts.",
        link: { label: "Common Crawl archive format", href: "https://www.commoncrawl.org/get-started#wat" },
      },
      {
        title: "Find pages losing clicks",
        body: "Connect a Search Console property in Integrations. Compare finalized Google clicks, impressions and CTR. Use the decline diagnosis to compare the two time periods against saved page changes and ranking evidence from the same site. The report shows which signals are available and which explanations still need investigation. Pages losing clicks highlights declines of at least 30% among rows present in both periods. The report also shows average-position declines, pages with at least 100 impressions and CTR under 2%, and matching queries in positions 5–20. This threshold is a review cue. Use the optional device or country breakdown to compare the same finalized periods for those groups. GA4 metrics are reported separately from a selected property.",
      },
      {
        title: "Compare backlink exports",
        body: "In Competitors, import CSVs with source and target URL columns for your project, a previous snapshot, or a competitor. New and lost entries reflect the supplied snapshots. CSV comparisons use the rows in your exports. The SiteRadar backlink index appears as a separate panel.",
      },
    ],
  },
  {
    slug: "reports-and-prompts",
    title: "Reports & repair prompts",
    description: "Keep the evidence connected to the work.",
    sections: [
      {
        title: "Branded and shared reports",
        body: "Open Export report and choose Branded report to prepare a client copy with your name or logo. Choose which detail sections to include in the preview, then print to PDF or download HTML. In Project settings, open Client report access and create a report key to give the holder read-only access to recent audit summaries. Paste the key into the client report page. Owners can revoke keys from the project. The same read-only key shows recent completed scheduled scans, so clients can revisit the report after each scheduled run.",
      },
      {
        title: "Resolve conflicting search signals",
        body: "SEO highlights pages that declare different canonical URLs or conflicting directives for the same crawler. GEO readiness flags cases where separate JSON-LD definitions give the same entity ID different names. Review the linked evidence before editing. Language variants and intentional aliases may be valid.",
      },
      {
        title: "Investigate a finding",
        body: "Open an issue to see its rule, severity, evidence, affected URLs, and suggested next step. Filter by category, severity, or URL to focus on a page or a class of issues.",
      },
      {
        title: "Build a repair prompt",
        body: "Select findings and open Fix prompt. Fix prompt shows a brief when there are findings and links back to scan progress while a scan is running. Open AI drafts for metadata suggestions or Branded report for client exports. Overview holds scan controls and progress. The Markdown brief includes those specific findings, URLs, evidence, and verification instructions. Leave all unchecked to include the full report. No source files are invented; your coding agent is asked to inspect the repository first.",
      },
      {
        title: "Export a report",
        body: "JSON contains the full audit snapshot. CSV contains findings and affected URLs, with spreadsheet-formula protection. PDF opens your browser’s print dialog for the current report view; choose Save as PDF.",
      },
      {
        title: "Verify your changes",
        body: "After applying fixes, choose Run again. Compare observations and lab measurements against a scan with the same device. A fix is not marked as verified until new evidence supports it.",
      },
    ],
  },
  {
    slug: "account-and-security",
    title: "Account & security",
    description: "How account access and local data are protected.",
    sections: [
      {
        title: "Administration access",
        body: "When email verification is configured, sign in with the designated owner mailbox, open the admin directory, and enter the code delivered to that mailbox. The verification grants admin access to the current sign-in session for up to 12 hours. A previously approved account for that same mailbox can also be authorized by the deployment owner. When a limited-time owner activation code is issued, sign in first, then enter that code on the admin page. The code can be used once.",
      },
      {
        title: "Account isolation",
        body: "Each account can read and manage only its own projects and audit reports. Sessions use random tokens stored as hashes on the server. Session cookies are HttpOnly and SameSite; HTTPS deployments also use Secure cookies.",
      },
      {
        title: "Passwords and integrations",
        body: "Passwords are salted and hashed with scrypt. Search-provider keys use AES-256-GCM encryption with a server-side key stored outside tracked source files. Password reset and email verification are not available in this local edition.",
      },
      {
        title: "Public destinations only",
        body: "The collector rejects private, loopback, link-local, metadata, and reserved addresses. HTTP redirects repeat DNS validation. Browser traffic passes through a local proxy that resolves, validates, and pins public destinations before connecting.",
      },
      {
        title: "Storage and deployment",
        body: "Accounts, sessions, projects, and reports are stored in the local SQLite database. Keep this local installation bound to loopback. Public production hosting needs HTTPS, backups, operational monitoring, and a deployment security review.",
      },
    ],
  },
  {
    slug: "operations-backups",
    title: "Backups & restore checks",
    description: "Keep a recoverable copy of production data and its encryption key.",
    sections: [
      {
        title: "Use persistent storage",
        body: "Mount a persistent volume for DATA_DIR before a production redeploy. Back up both the SQLite database and its local secrets key when present. Keep backups private and store a copy outside the container.",
      },
      {
        title: "Backup and verification commands",
        body: "From the API repository, run node scripts/sqlite-backup.mjs backup <data-dir> <new-backup-dir>. Then run node scripts/sqlite-backup.mjs verify <backup-dir>. The tool reads a consistent database snapshot and verifies checksums, core tables and SQLite integrity using a temporary restored copy.",
      },
      {
        title: "Rehearse recovery",
        body: "Practice a cutover with a disposable copy first. Check account authentication and integration decryption on the restored environment before switching live traffic. A passing archive check confirms database integrity and does not replace a service-level recovery run.",
      },
    ],
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    description: "Clear reasons and practical next steps.",
    sections: [
      {
        title: "A scan is queued",
        body: "The separate Node worker must be running. Start the app with npm run dev or npm start; both start the web server and worker. Queued runs survive a restart.",
      },
      {
        title: "A score is unavailable",
        body: "Open the report’s measurement notice. A browser or Lighthouse failure reports its actual error. The remaining collected findings are preserved. Run again to retry; a missing measurement is never presented as a zero score.",
      },
      {
        title: "A URL redirects outside scope",
        body: "Use the final canonical origin, including the correct www or non-www version. Off-origin navigation is blocked so an audit cannot silently expand its authorized scope.",
      },
      {
        title: "Coverage stops before every page is checked",
        body: "Open Crawl coverage and expand the reason counts. A site with 5,000 URLs can reach its time budget before the page limit. Import the remaining URL examples into a targeted scan when you need results for those pages.",
      },
      {
        title: "Robots.txt blocks the scan",
        body: "Review your site’s crawl policy. SiteRadar does not bypass robots rules, login walls, CAPTCHAs, or access protection.",
      },
      {
        title: "No keyword position appears",
        body: "Open a saved keyword on Google or run another audit when automatic search is available. The Keywords view shows each query’s observed depth and provider errors. Search position depends on the keyword and context.",
      },
    ],
  },
  {
    slug: "wordpress-repairs",
    title: "WordPress repairs",
    description: "Preview, verify, and roll back supported WordPress and SEO plugin fields.",
    sections: [
      {
        title: "Check compatibility before installing",
        body: "SiteRadar Repair 1.1.0 requires WordPress 6.2 or later, PHP 7.4 or later, and standard MySQL or MariaDB InnoDB tables with utf8mb4 text columns. It covers built-in posts and pages. Excerpts are available for posts only. Activate per site in multisite. Upload the ZIP under Plugins in WordPress.",
        link: { href: "/downloads/siteradar-repair.zip", label: "Download SiteRadar Repair" },
      },
      {
        title: "Preview and apply",
        body: "In WordPress, open Tools → SiteRadar Repair. Enter the exact post or page ID and select a supported field. Yoast SEO and Rank Math support individual SEO title and meta description overrides with one active provider and exactly one existing value for the chosen field. For an inherited value, create an override in the provider first. Preview the before and after values, then apply. Use your WordPress editor or SEO plugin to change H1, image alt text, canonical URLs, schema, internal links, template fields, and custom post types.",
      },
      {
        title: "Verify and roll back",
        body: "Keep the repair ID. The plugin verifies the saved field and refuses stale repairs when the relevant record has changed. To revert, look up the repair ID and approve rollback. Refresh provider indexes and page caches as needed, then run the same audit to check public output. In Overview, compare findings on URLs successfully checked in both scans.",
      },
    ],
  },
  {
    slug: "changelog",
    title: "Changelog",
    description: "Product changes, measurement coverage, and the evidence behind them.",
    sections: [
      {
        title: "2026-11-29 · Coverage, performance samples, and operational checks",
        body: "Targeted URL imports, crawl depth and coverage diagnostics show what was checked. Lighthouse aggregates the measured sample. Keyword Research supports metric imports and seasonality, and Competitors includes independent Common Crawl captures. Search Console combines decline signals with saved audit evidence. GEO readiness and WCAG guidance are visible in reports. WordPress Repair adds Yoast SEO and Rank Math overrides. The operational docs cover backup and restore checks.",
      },
      {
        title: "2026-11-29 · Internal link and Search Console diagnostics",
        body: "Pages adds inbound-source counts and shortest observed click depth. Crawl findings cover duplicate titles and descriptions, observed canonical and pagination target problems, and applicable noindex response headers. Search Console highlights click declines of 30% or more, declining query positions, CTR review candidates, and optional device and country comparisons.",
      },
      {
        title: "2026-11-29 · Multi-page performance and crawl coverage",
        body: "Lighthouse can measure multiple pages per audit. The Performance report describes its sample. Overview shows attempted URLs, rendered pages, fallback count, and why the crawl ended.",
      },
      {
        title: "2026-11-29 · Arabic and multilingual SEO",
        body: "Arabic checks cover RTL, configured document language, character encoding and localized markup. A 600-page deterministic regression verifies evidence and URL attribution for common Arabic and multilingual issues. This internal fixture does not represent a timed live crawl.",
      },
      {
        title: "2026-11-29 · Search opportunities and observed backlinks",
        body: "Search Console reports click losses and CTR review cues. Competitors reports observed keyword gaps and rival URLs across comparable queries. Public link observations are opt-in and include evidence and dates.",
      },
      {
        title: "2026-11-29 · WordPress repair approval and rollback",
        body: "SiteRadar Repair offers an in-site approval flow for plain-text post titles and excerpts with a preflight comparison, exact-field verification, and rollback when the record is still current.",
      },
    ],
  },
];
