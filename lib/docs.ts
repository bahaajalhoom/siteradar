export type GuideSection = { title: string; body: string; link?: { href: string; label: string; download?: boolean } };
export type Guide = { slug: string; title: string; description: string; sections: GuideSection[] };
const articles: Guide[] = [
  {
    slug: "audit-v2",
    title: "Audit v2 methodology",
    description: "Read the score, audit coverage, evidence and limits of a versioned SiteRadar scan.",
    sections: [
      { title: "Open a versioned report", body: "After a scan, open Overview for the scores and Issues for evidence. Fix prompt turns observed issues and review items, including low-priority notices, into one repair brief. Older saved scans are not recalculated." },
      { title: "How scores are calculated", body: "Technical SEO and Content and Intent each carry 25%. On-page SEO and Performance and UX each carry 15%. AEO and GEO each carry 10%. Scores are averaged using the weights of available categories; below 50% available weight, no overall score is shown. AIO is separate and does not change the overall score." },
      { title: "What deducts points", body: "A category starts at 100 when there is enough evidence. A finding deducts severity points × confidence × share of eligible pages affected (site-level findings use a share of 1). Severity points: critical 20, high 10, medium 5, low 2 and notice 0. For example, a high-confidence high issue affecting 2 of 10 eligible pages deducts 2 points when confidence is 1. Related findings can share one root cause; only its largest penalty is counted. Unknown and inapplicable checks are not failures." },
      { title: "Coverage and evidence", body: "The crawl inventory describes discovered URLs. It cannot establish the total size of a site. Review skipped URLs, scan limits, source, confidence and unknown rules before comparing results. Provisional scores describe the available sample. Use Issues to filter by category, severity, status, scope, confidence, affected URL or rule ID." },
      { title: "Read indexing and page-type observations", body: "A page with a consistent noindex directive does not need a canonical for this check. The report still records noindex as an observation. Conflicting directives, a noindexed homepage and canonical targets that themselves return noindex still warrant review. An inferred page type describes the evidence from HTML; it is not a defect." },
      { title: "Diagnose an unmeasured category", body: "When a category has no score, its card and Fix prompt show the saved reason and what to verify next. Missing GEO or AIO measurements do not imply a failed crawl. Inspect the relevant rendered HTML and add a real source only when there is an actual quotation or attributed claim. The diagnosis is separate from confirmed issues; scored results and deductions do not change." },
      { title: "Content, answers and citations", body: "HTML evidence and model-assisted suggestions carry distinct evidence states. Review model suggestions against their excerpt and check cited sources before editing. A heading, JSON-LD type, nearby text or a discovery file does not establish content quality. llms.txt and llms-full.txt are optional." },
      { title: "Performance and organic search", body: "Lighthouse reports are lab observations for the selected device. When configured, the Chrome UX Report adds origin-level LCP, INP and CLS percentiles for the selected device and collection window. Missing browser or field data stay unmeasured. Use Google Search Console for property data and Keywords for saved organic rankings." },
      { title: "Compare like for like", body: "Compare scans with the same site, target device, crawl scope and rule version. If those inputs changed, use the coverage and per-page evidence before treating a score change as a regression." },
    ],
  },
  {
    slug: "aeo-aio",
    title: "AEO & AIO",
    description: "Review answer readiness, quotation attribution and snippet eligibility.",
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
        body: "SiteRadar reviews detectable quotation attribution and flags Google snippet opt-outs such as nosnippet and max-snippet:0. Verify the source and preserve intentional opt-outs. These checks do not guarantee inclusion in search features.",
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
        body: "Choose New website, enter the canonical HTTPS URL, and set your country, language, device, and crawl scope. Open Keywords & city for optional search inputs or Crawl & performance to set limits, selected URLs, and Lighthouse coverage. Those options stay collapsed until you need them, and approval and Start website audit stay visible below. Confirm permission and start the audit.",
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
        body: "Use the Audit v2 methodology for the weighted overall score and deductions. The Performance card uses successful Lighthouse lab measurements from the selected device; the report shows the sample, median, lowest pages and URL groups. Accessibility averages successful Lighthouse accessibility measurements. Saved results keep the methodology used when they were run.",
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
        title: "Content readiness",
        body: "GEO readiness checks content organization and structured entities. In Issues, AEO looks for nearby answer-shaped text after question headings. AIO checks quotation attribution and Google snippet opt-outs in HTML and response headers. Review whether an opt-out is intentional before changing it. These checks do not verify answer relevance, source accuracy, or placement.",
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
        title: "Using saved keywords without a provider",
        body: "Saved keywords stay visible with direct Google search links. Browser results depend on your search settings and location. A score of 100 in the SEO audit is possible even when the site is absent from the first 30 results for a keyword.",
      },
      {
        title: "Provider costs and limits",
        body: "SiteRadar’s page audit does not need a search provider. Automatic Google positions require a configured provider. An optional personal SerpApi key uses your own credits. Each checked keyword can request up to three result pages and report up to 30 organic positions; partial checks show their actual depth.",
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
        title: "Map keywords to existing pages",
        body: "In Keywords, open Keyword-to-page map. It lists pages observed on the same project origin, plus the source, market, device, timestamp and saved result depth when known. A partial or absent sample is not a ranking verdict. Choose an existing target to review and download a JSON draft. Several observed pages, or a switch in the leading page across comparable checks, are review signals, not proof of harmful cannibalization.",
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
        body: "When matching archive data has been imported, Competitors can show historic referring domains and captures. No archive entries means there was no matching evidence in the supplied files, not that the site has no links.",
        link: { label: "Common Crawl archive format", href: "https://www.commoncrawl.org/get-started#wat" },
      },
      {
        title: "Find pages losing clicks",
        body: "Connect a Search Console property in Integrations. Compare finalized Google clicks, impressions and CTR. Use the decline diagnosis to compare the two time periods against saved page changes and ranking evidence from the same site. The report shows which signals are available and which explanations still need investigation. Pages losing clicks highlights declines of at least 30% among rows present in both periods. The report also shows average-position declines, pages with at least 100 impressions and CTR under 2%, and matching queries in positions 5–20. This threshold is a review cue. Use the optional device or country breakdown to compare the same finalized periods for those groups. GA4 metrics are reported separately from a selected property.",
      },
      {
        title: "Compare organic competitor snapshots",
        body: "In Competitors → Organic search visibility rivals, expand a domain to see the saved query, result URL, provider, UTC capture time, market and number of returned results. Competitor changes only pairs saved snapshots from the same project with matching query, recorded provider, reported market, language, device and returned positions. Expand Matched snapshot evidence to see paired captures. Partial or unknown context can still show individual observations but does not produce a change comparison.",
      },
      {
        title: "Compare backlink exports",
        body: "In Competitors, import CSVs with source and target URL columns for your project, a previous snapshot, or a competitor. New and lost entries reflect the supplied snapshots. CSV comparisons use the rows in your exports. Record the source, capture date, and coverage under Record provenance if known; these are user-entered, not verified. Competitor gaps show up to three source and target pairs from that file per referring domain. Missing rows do not prove a link was removed. The SiteRadar backlink index appears separately.",
      },
      {
        title: "Review potential backlink opportunities",
        body: "In Competitors → Backlink intelligence, load your project CSV and a competitor CSV. Under Only in competitor export, shortlist up to 20 domains with observed source and target URLs. Review whether they are editorially relevant and confirm the checklist against spam, paid links and automated outreach before downloading the local JSON. It retains file provenance; it is not live link verification and never contacts anyone.",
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
        title: "Share an aggregate summary without audit details",
        body: "In Branded report, set Report format to Summary without audit details. The preview, HTML and print output include recorded scores and aggregate page and issue counts, with any sample or partial-data warning. This format excludes the audited site, project and audit identifiers, URLs, raw findings and settings. Review any branding or logo you add because it remains in the output. Nothing is uploaded by SiteRadar in this workflow.",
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
        body: "Open Fix prompt after the audit. The current Audit v2 brief includes all observed issues and review items, including low-priority notices, with matching URLs, available evidence and verification steps. Copy it to your coding assistant, check the proposed changes and rerun the same audit after applying them.",
      },
      {
        title: "Export a report",
        body: "JSON contains the full audit snapshot. CSV contains findings and affected URLs, with spreadsheet-formula protection. PDF opens your browser’s print dialog for the current report view; choose Save as PDF.",
      },
      {
        title: "Plan repairs from saved findings",
        body: "In a completed audit, Repair priorities shows three rows at a time. Choose View fix to see the recommended change and affected URLs immediately. Open Why this is a priority to see the evidence source and reason. Add to plan, enter an owner and a date, then open Manage repair plan to download or import your draft. Earlier results are under Compare with an earlier scan. Tasks that do not belong to that report are skipped or rejected; current drafts are kept. The draft is not stored on the server and does not notify anyone. Use a targeted scan to verify affected URLs. The comparison counts changes only where the same URL and check were observed in both scans; a missing check is not a fix.",
      },
      {
        title: "Compare page snapshots",
        body: "Open Compare page snapshots under Repair priorities. SiteRadar checks the last completed audit for the same project, start URL, market, language and device. Only URLs with saved HTTP responses in both scans are compared. Title, description, headings, canonical, indexability and detected schema types require a successful response and the same rendering method in both scans. Differences do not prove that a release caused them.",
      },
      {
        title: "Verify an earlier repair plan",
        body: "Open a newer completed audit for the same project. In Repair priorities, open Verify a plan from an earlier audit and select the version 2 SiteRadar plan JSON. The original audit must still exist in project history. The report checks matching rules and URLs in the same market, language and device. An item is verified in the new scan only when every saved affected URL explicitly passes the same check. Anything missing or uncertain is not counted as fixed. Site-wide and low-confidence findings need human review. Nothing is uploaded or run automatically.",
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
    description: "Understand project access, safe scanning and credential handling.",
    sections: [
      {
        title: "Account isolation",
        body: "Each account can read and manage only its own projects and audit reports. Sessions use random tokens stored as hashes on the server. Session cookies are HttpOnly and SameSite; HTTPS deployments also use Secure cookies.",
      },
      {
        title: "Passwords and integrations",
        body: "Keep your SiteRadar password, report keys and integration credentials private. Only connect properties and accounts you are permitted to use. Revoke report keys when you no longer need them.",
      },
      {
        title: "Public destinations only",
        body: "The collector rejects private, loopback, link-local, metadata, and reserved addresses. HTTP redirects repeat DNS validation. Browser traffic passes through a local proxy that resolves, validates, and pins public destinations before connecting.",
      },
      {
        title: "Storage and deployment",
        body: "Project history belongs to the signed-in account. Export a copy before sharing a report or relying on one saved snapshot as your only copy.",
      },
    ],
  },
  {
    slug: "troubleshooting",
    title: "Troubleshooting",
    description: "Clear reasons and practical next steps.",
    sections: [
      {
        title: "Check SiteRadar service status",
        body: "The status page checks whether the public SiteRadar API answers from your browser, without signing in. It shows UTC time and separates an HTTP error, an unexpected response, a timeout and a connection problem. This one check does not verify sign-in, scan workers, external integrations, historical uptime or any SLA.",
        link: { href: "/status/", label: "Open SiteRadar service status" },
      },
      {
        title: "A scan is queued",
        body: "Open Overview to check progress. A queued audit waits for a worker; avoid repeatedly starting the same project. If it remains queued or fails, keep the audit URL, time and visible status for support. A cancelled or failed scan can contain partial evidence; use a completed scan for your baseline.",
      },
      {
        title: "A score is unavailable",
        body: "Open the report’s measurement notice. A browser or Lighthouse failure reports its actual error. The remaining collected findings are preserved. Run again to retry; a missing measurement is never presented as a zero score.",
      },
      {
        title: "A page is intentionally excluded from search",
        body: "Do not remove noindex from a login screen, key-gated report, example report, or status utility just to clear a finding. SiteRadar reports the observed directive; it does not know the page owner's intent. Change it only if the public page is meant to appear in search, then verify its served directives and use Search Console to check indexing separately.",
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
        body: "SiteRadar Repair 1.4.0 requires WordPress 6.2 or later, PHP 7.4 or later, and standard MySQL or MariaDB InnoDB tables with utf8mb4 text columns. It covers built-in posts and pages. Excerpts are available for posts only. Activate per site in multisite. Upload the ZIP under Plugins in WordPress.",
        link: { href: "/downloads/siteradar-repair.zip", label: "Download SiteRadar Repair", download: true },
      },
      {
        title: "Preview and apply",
        body: "In WordPress, open Tools → SiteRadar Repair. Enter the exact post or page ID and select a supported field. Yoast SEO and Rank Math support individual SEO title and meta description overrides with one active provider and exactly one existing value for the chosen field. For an inherited value, create an override in the provider first. Preview the before and after values, then apply. Use your WordPress editor or SEO plugin to change H1, image alt text, canonical URLs, schema, internal links, template fields, and custom post types.",
      },
      {
        title: "Bring an approved handoff into WordPress",
        body: "Download the approved draft package in Content Editor. Update SiteRadar Repair to 1.4.0, then open Tools → SiteRadar Editorial and paste the JSON. For an update, enter the exact original post or page ID. Review the preview, then approve saving a separate draft. This never overwrites the original or publishes it. The SEO description shows as an editorial note, not a Yoast or Rank Math override. If you no longer need the draft, move it to Trash using WordPress.",
        link: { href: "/content-editor/", label: "Open Content Editor" },
      },
      {
        title: "Approve a WordPress schedule for a new page",
        body: "In Tools → SiteRadar Editorial → Schedule a new SiteRadar page, enter the imported draft ID and a UTC time 5 minutes to 90 days ahead. Review the draft and approve the proposed time separately. The plugin refuses stale previews and update copies of existing pages. WordPress queues publication; it is not published on approval. Before the scheduled time, you can return the page to Draft in WordPress. SiteRadar campaign pause does not cancel a WordPress schedule. This does not generate or schedule a whole campaign.",
        link: { href: "https://wordpress.org/documentation/article/page-post-settings-sidebar/", label: "WordPress status and scheduling" },
      },
      {
        title: "Check scheduled and published drafts",
        body: "Use the ID shown after import in Tools → SiteRadar Editorial → Check publication status. WordPress reports draft, scheduled (UTC), still unpublished after its scheduled time, or published. For an existing URL, do not publish the separate working copy as a replacement. The status tool never changes a post or schedule. Open the published permalink signed out to verify public access. A checklist pause does not change a WordPress schedule.",
        link: { href: "https://wordpress.org/documentation/article/page-post-settings-sidebar/", label: "WordPress scheduling guide" },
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
        title: "2026-12-07 · Distinguish indexing notices from problems",
        body: "New audits no longer ask consistently noindexed pages to declare a canonical. The report keeps noindex and inferred page types as observations, while still flagging homepage exclusions, conflicting directives and unsafe canonical targets for review.",
        link: { href: "/docs/audit-v2/", label: "Read the Audit v2 methodology" },
      },

      {
        title: "2026-12-07 · Diagnose missing audit measurements",
        body: "Unscored categories now explain what evidence is missing and put a suggested verification step into the repair prompt. The prompt separates measurement gaps from confirmed problems; measured results and scores do not change.",
        link: { href: "/docs/audit-v2/", label: "Read the measurement guidance" },
      },
      {
        title: "2026-12-07 · Clearer answers and tool guidance",
        body: "Clarified three homepage answers and how saved keywords work without a provider. Five browser tools now include practical guidance for choosing input and interpreting results, without adding uploads or changing their outputs.",
        link: { href: "/docs/", label: "Read the SiteRadar guides" },
      },
      {
        title: "2026-12-07 · Clear repair actions",
        body: "Each repair priority has a visible View fix button. It immediately reveals the recommendation and affected pages without adding height to the closed list. Open Manage repair plan or Compare with an earlier scan for those workflows.",
        link: { href: "/docs/reports-and-prompts/", label: "Read the repair workflow" },
      },
      {
        title: "2026-12-07 · SiteRadar page audit fixes",
        body: "Fixed the heading structure on the client report and example performance pages, aligned pricing markup with the visible heading, and clarified answers on the homepage and website audit guide. Utility and sample pages remain excluded from search.",
        link: { href: "/docs/troubleshooting/", label: "Read indexing troubleshooting" },
      },
      {
        title: "2026-12-07 · Compact repair priorities",
        body: "Overview shows three compact priorities at a time. Expand one item for recommendations, affected URLs and draft controls. Repair plans and comparisons remain available in separate expandable sections.",
        link: { href: "/docs/reports-and-prompts/", label: "Read the repair priorities guide" },
      },
      {
        title: "2026-12-07 · Simpler scan setup",
        body: "The scan dialog now puts the website, device, country and language first. Crawl and search options expand separately, and the permission and Start controls stay visible while you scroll. The scan rules and default limits are unchanged.",
        link: { href: "/docs/getting-started/", label: "Read the scan setup guide" },
      },
      {
        title: "2026-12-07 · Arabic documentation",
        body: "Switch languages to read the guide text, navigation, search and changelog in Arabic, not just change the layout direction. Section links and release dates are unchanged.",
        link: { href: "/docs/", label: "Open SiteRadar documentation" },
      },
      {
        title: "2026-12-07 · Export a private client summary",
        body: "Use the aggregate format in Branded report to share saved scores and totals without the audited site, URLs or individual findings. The detailed report is still available.",
        link: { href: "/docs/reports-and-prompts/", label: "Read the report export guide" },
      },
      {
        title: "2026-12-07 · Review backlink opportunities",
        body: "Shortlist link opportunities from observed competitor exports, note evidence and complete an editorial checklist before downloading a private review. No outreach is sent.",
        link: { href: "/docs/search-rankings/", label: "Read the backlink opportunities guide" },
      },
      {
        title: "2026-12-07 · Compare content campaign outcomes",
        body: "Compare Search Console page exports for two equivalent periods within a content batch without connecting an account. The result shows matched page counts, click and impression changes, and unmeasured pages. Input remains in your tab.",
        link: { href: "/docs/content-and-topics/", label: "Read the campaign outcomes guide" },
      },
      {
        title: "2026-12-07 · Check SiteRadar API status",
        body: "Check whether the SiteRadar API responds from your browser, with a UTC timestamp and separate timeout, connection and HTTP error states. No sign-in is required.",
        link: { href: "/status/", label: "Open service status" },
      },
      {
        title: "2026-12-07 · Compare organic competitor snapshots",
        body: "See the capture time, search source, confirmed market and result depth behind a competitor result. Changes require comparably measured saved snapshots; unknown sources do not count.",
        link: { href: "/docs/search-rankings/", label: "Read the search rankings guide" },
      },
      {
        title: "2026-12-07 · Approve WordPress publication schedules",
        body: "SiteRadar Repair 1.4.0 can queue one newly imported page through WordPress after a fresh preview and explicit UTC approval. Existing page copies stay draft-only in the plugin. Return to Draft in WordPress before the event to cancel.",
        link: { href: "/docs/wordpress-repairs/", label: "Read the WordPress scheduling guide" },
      },
      {
        title: "2026-12-07 · WordPress publication status",
        body: "SiteRadar Repair 1.3.0 reads the WordPress state of an imported draft. Check schedules in UTC, see when a time passed without publication, and open a published permalink for manual verification. SiteRadar does not publish or set the schedule.",
        link: { href: "/docs/wordpress-repairs/", label: "Read the WordPress guide" },
      },
      {
        title: "2026-12-07 · Backlink comparison evidence",
        body: "Record where a snapshot came from, when it was captured, and its coverage. Referring domains found only in a competitor export now include sample source and target pairs from that file. No link is checked live.",
        link: { href: "/docs/search-rankings/", label: "Read the backlink guide" },
      },
      {
        title: "2026-12-07 · Track content batch progress",
        body: "Content Editor can track reviewed and skipped URLs by week. Pause the checklist, resume it, stop it permanently or download progress and reopen it later. Outcomes are entered by the reviewer, not measured or published by SiteRadar.",
        link: { href: "/docs/content-and-topics/", label: "Read the batch tracking guide" },
      },
      {
        title: "2026-12-07 · WordPress draft import and content batch planning",
        body: "SiteRadar Repair 1.2.0 can preview an approved editorial handoff and save a separate WordPress draft, without editing the original. Content Editor can prepare a dated, capped checklist for existing pages; it does not run automatically.",
        link: { href: "/docs/wordpress-repairs/", label: "Read the WordPress guide" },
      },
      {
        title: "2026-12-07 · Content brief and manual approval",
        body: "Content Editor now lets you decide whether to update, create, or hold a page, record audience and search intent, then review and download an approved draft. Any edit clears approval. The draft stays in the open tab and nothing is published.",
        link: { href: "/docs/content-and-topics/", label: "Read the editorial workflow" },
      },
      {
        title: "2026-12-07 · Map search keywords to pages",
        body: "Keywords now shows which URLs were observed for a phrase and lets you choose and download an existing target for review. A matching Search Console browser connection can load query-page opportunities; GA4 identifies its property and keeps analytics metrics separate from search metrics.",
        link: { href: "/docs/search-rankings/", label: "Read search measurement guides" },
      },
      {
        title: "2026-12-07 · Verify a repair plan against a newer audit",
        body: "Open a plan from a prior audit in the same project and see which tasks explicitly passed, still show the original problem, or need more evidence. The plan stays in the browser and does not start any new scan.",
        link: { href: "/docs/reports-and-prompts/", label: "Verify a repair plan" },
      },
      {
        "title": "2026-12-07 · Import a repair plan and compare page snapshots",
        "body": "Open Repair priorities in a completed audit to import a plan for that report. Compare saved HTTP status, indexability, canonical, title, description, H1 and schema observations across matching full or targeted scans. An absent page is not marked deleted or fixed.",
        "link": {
          "href": "/docs/reports-and-prompts/",
          "label": "Read the repair workflow"
        }
      },
      {
        "title": "2026-12-07 · Prioritize fixes and download a repair plan",
        "body": "Audit v2 gives a reason for each priority, links it to affected URLs, and opens a targeted scan for verification. Add an owner, due date and status and download the plan. Drafts do not notify anyone and are not stored on the server.",
        "link": {
          "href": "/docs/reports-and-prompts/",
          "label": "See repair priorities"
        }
      },
      {
        "title": "2026-12-07 · Scan reliability and Google retry",
        "body": "Delayed progress responses no longer move a stopped or completed audit back to running. Retry Google reporting from Overview; when evidence is no longer available, stale provider data is not included in a new repair brief.",
        "link": {
          "href": "/docs/troubleshooting/",
          "label": "Open troubleshooting"
        }
      },
      {
        "title": "2026-12-07 · Report consistency and partial evidence",
        "body": "Cancelled and failed scans identify saved partial evidence. The client report and Report API use the saved Audit v2 score, including a missing score when there is insufficient evidence. Whole-site coverage is separate from the discovered URL sample.",
        "link": {
          "href": "/docs/audit-v2/",
          "label": "Read the methodology"
        }
      },
      {
        "title": "2026-12-07 · SiteRadar MCP sign-in and logo",
        "body": "The OAuth sign-in uses SiteRadar branding. The MCP endpoint serves the SiteRadar icon and advertises it to compatible clients. The client controls which icon it displays.",
        "link": {
          "href": "/docs/developer-integrations/",
          "label": "Open connection setup"
        }
      },
      {
        "title": "2026-12-07 · New documentation hub",
        "body": "Guides are organized into five topics with search, category filters, and mobile navigation. The Audit v2 guide explains category weights, deductions and missing evidence.",
        "link": {
          "href": "/docs/",
          "label": "Browse all guides"
        }
      },
      {
        title: "2026-11-29 · Coverage, performance samples, and operational checks",
        body: "Targeted URL imports, crawl depth and coverage diagnostics show what was checked. Lighthouse aggregates the measured sample. Keyword Research supports metric imports and seasonality, and Competitors includes independent Common Crawl captures. Search Console combines decline signals with saved audit evidence. GEO readiness and WCAG guidance are visible in reports. WordPress Repair adds Yoast SEO and Rank Math overrides. ",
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
  {
    "slug": "content-and-topics",
    "title": "Content editor, topic coverage & content gaps",
    "description": "Review a draft and map the topics your pages actually cover.",
    "sections": [
      { "title": "Plan the change before drafting", "body": "Open Content Editor and set your page decision, target, audience, goal and search intent. For an existing page, use a same-site HTTPS address. Before creating a page, document why an existing page cannot meet the need. Source links are references for the reviewer; SiteRadar does not fetch them." },
      {
        "title": "Edit a draft",
        "body": "Paste your draft and set its proposed title and description. Review the search snippet preview, heading order and sentence-length hints. The editor analyzes the draft in this browser; it does not publish or predict the snippet Google will choose.",
        "link": {
          "href": "/content-editor/",
          "label": "Open Content Editor"
        }
      },
      { "title": "Review and hand off", "body": "Use the outline, repeated paragraph cues and snippet preview as review aids. Confirm scope, fact checking and editorial review to download the draft package. Any edit to the brief or draft clears your confirmations. This is a manual handoff, not a CMS import, automatic repair, or publication." },
      { "title": "Plan a batch of page updates", "body": "Expand Plan a batch of page updates in Content Editor. Enter existing HTTPS URLs from your site, a start date, pages per week and maximum pages. SiteRadar previews a dated checklist that you can download. It will not schedule jobs, spend credits or change any page." },
      { "title": "Track and resume a batch", "body": "After previewing the plan, select Start tracking this batch. Open a week and mark pages reviewed or skipped. These are manual outcomes, not proof of publication or SEO change. Pause to lock outcomes temporarily, or confirm Stop to lock that campaign permanently. Before closing the tab, download progress. To reopen it, enter the same HTTPS website in the brief and use Import a saved checklist or campaign. The original checklist format can also be imported. No data is saved to a server or automatically kept on this device." },
      { "title": "Compare campaign outcomes", "body": "Within a tracked batch, open Compare campaign outcomes. Use two Search Console Pages exports from the same property, filters and search type. Keep URL, Clicks and Impressions columns and enter the exact dates for equal, non-overlapping periods. Only campaign URLs with valid records in both files count; missing and duplicate rows do not become zero. Download the measured pairs and coverage as JSON if needed. Nothing is uploaded, and a change in traffic does not prove causation." },
      {
        "title": "Check your coverage",
        "body": "Supply the topics you want to cover and the pages or notes that support them. Review topics with missing evidence before planning a new page.",
        "link": {
          "href": "/topic-coverage/",
          "label": "Open Topic Coverage"
        }
      },
      {
        "title": "Compare with competitors",
        "body": "Enter your topic list and up to three competitor lists. Use the missing topics as a research shortlist. The tool compares supplied lists, not competitor traffic or the whole market.",
        "link": {
          "href": "/content-gap/",
          "label": "Open Content Gap"
        }
      }
    ]
  },
  {
    "slug": "local-search",
    "title": "Local listings & GeoGrid",
    "description": "Review listing consistency and map the ranks you measured.",
    "sections": [
      {
        "title": "Review your listings",
        "body": "Enter the business’s authoritative name, address and phone, then add listing observations. Resolve mismatches against the actual record. The tool does not fetch or edit Google Business Profiles.",
        "link": {
          "href": "/local-seo/",
          "label": "Open Local SEO"
        }
      },
      {
        "title": "Read a local rank grid",
        "body": "Paste GeoGrid observations in CSV or TSV using the format shown in the tool. Compare points from the same keyword, source, market and time. A missing point was not measured; ‘not found’ refers only to the recorded search depth.",
        "link": {
          "href": "/local-rank-grid/",
          "label": "Open GeoGrid"
        }
      }
    ]
  },
  {
    "slug": "technical-review-tools",
    "title": "Technical review tools",
    "description": "Use crawl logs, response headers and your own rules to investigate a finding.",
    "sections": [
      {
        "title": "Review crawler logs",
        "body": "Paste or import your own web-server logs. Group requests, redirects and failures by path. A bot name in a user-agent string alone does not authenticate a crawler.",
        "link": {
          "href": "/log-analyzer/",
          "label": "Open Log Analyzer"
        }
      },
      {
        "title": "Review HTTP headers",
        "body": "Paste an existing HTTP response header block. Review configured controls such as HSTS, CSP and cookie flags. This passive review neither contacts a site nor tests vulnerabilities.",
        "link": {
          "href": "/security-check/",
          "label": "Open Header Review"
        }
      },
      {
        "title": "Apply custom HTML rules",
        "body": "Paste HTML and define tag or attribute count rules with minimum and maximum thresholds. Import or export rule definitions as JSON. Pasted HTML is analyzed as data, not executed.",
        "link": {
          "href": "/custom-audit-rules/",
          "label": "Open Custom Audit Rules"
        }
      }
    ]
  },
  {
    "slug": "ecommerce-markup",
    "title": "Product & offer markup",
    "description": "Review the product details you actually expose in JSON-LD.",
    "sections": [
      {
        "title": "Check product and offer data",
        "body": "Paste your Product, Offer or AggregateOffer JSON-LD. Check the displayed price, currency and availability messages against your page. Missing values are distinct from a valid zero price.",
        "link": {
          "href": "/ecommerce-seo/",
          "label": "Open Product Markup Review"
        }
      },
      {
        "title": "Verify on the live page",
        "body": "After editing the source, check the output on the exact product URL. A valid JSON-LD sample is not a promise of eligibility for Google rich results."
      }
    ]
  },
  {
    "slug": "experiments-and-forecast",
    "title": "SEO experiments, forecasts & visual comparison",
    "description": "Measure an observed change without inventing traffic or causality.",
    "sections": [
      {
        "title": "Compare test and control CTR",
        "body": "Provide clicks and impressions for test and control pages in comparable before and after windows. Read the change in percentage points. The tool does not split traffic or prove causation.",
        "link": {
          "href": "/seo-experiment/",
          "label": "Open Experiment Analyzer"
        }
      },
      {
        "title": "Forecast from your own data",
        "body": "Import Search Console Dates CSV with Date and Clicks columns and complete periods. Review rolling historical error and the uncertainty range when enough history is available. The forecast is not a guarantee.",
        "link": {
          "href": "/traffic-forecast/",
          "label": "Open Traffic Forecast"
        }
      },
      {
        "title": "Compare screenshots",
        "body": "Supply two image captures to review changed pixels. Capture with the same page dimensions and scroll position where possible. This is an on-demand local comparison, not scheduled monitoring.",
        "link": {
          "href": "/visual-compare/",
          "label": "Open Visual Comparison"
        }
      }
    ]
  },
  {
    "slug": "html-and-chrome",
    "title": "HTML repair preview & Chrome page check",
    "description": "Preview metadata edits and inspect the active page without a full crawl.",
    "sections": [
      {
        "title": "Preview a metadata patch",
        "body": "Paste a complete HTML document, enter the intended title and description, and review the before and after output. Download the result and apply it to your source yourself. The preview does not edit a live site.",
        "link": {
          "href": "/html-seo-repair/",
          "label": "Open HTML Repair"
        }
      },
      {
        "title": "Inspect the active Chrome tab",
        "body": "Download and unzip the extension. In Chrome, open chrome://extensions, enable Developer mode, and choose Load unpacked. Request a page check to inspect title, description, H1, canonical, robots and language. This is an unpacked preview, not a Chrome Web Store install or an index check.",
        "link": {
          "href": "/browser-extension/",
          "label": "Open Extension Guide"
        }
      }
    ]
  },
  {
    "slug": "developer-integrations",
    "title": "Remote MCP & Report API",
    "description": "Choose the connection that matches what you want to do.",
    "sections": [
      {
        "title": "Use Remote MCP with OAuth",
        "body": "Copy the server URL from the connection guide into an OAuth-capable client. Sign in to SiteRadar in the browser. Start with “List my SiteRadar projects.” Then create a project or queue a scan only for a website you are authorized to audit. MCP cannot edit a live site or publish changes.",
        "link": {
          "href": "/mcp/",
          "label": "Open MCP Setup"
        }
      },
      {
        "title": "Use a scoped read-only report key",
        "body": "In Project settings, create a key under Client report access. The API returns recent completed audit summaries for that project. Keep the bearer key out of source control and revoke it if exposed. Use the example and OpenAPI file in the API reference.",
        "link": {
          "href": "/report-api/",
          "label": "Open Report API"
        }
      },
      {
        "title": "Share without an MCP client",
        "body": "Use the client report page with a project report key, or send an exported copy. Treat the key like a password: anyone holding it can read its scoped summaries until it expires or is revoked.",
        "link": {
          "href": "/client-report/",
          "label": "Open Client Report"
        }
      }
    ]
  },
  {
    "slug": "google-integrations",
    "title": "Search Console & Google Analytics",
    "description": "Understand organic search activity and analytics from your own connected properties.",
    "sections": [
      {
        "title": "Connect a property",
        "body": "Open Integrations in your workspace. If Google connection is available, authorize the account that can access the property and choose the correct website property. These measurements are separate from the SiteRadar crawl.",
        "link": {
          "href": "/app/",
          "label": "Open Workspace"
        }
      },
      {
        "title": "Read Search Console evidence",
        "body": "Compare finalized clicks, impressions and CTR across equivalent periods. Review decline candidates alongside saved crawl evidence. Compare the same property, period length, device and country before interpreting changes."
      },
      { "title": "Find query and page opportunities", "body": "In the Google Search Console section of an audit, choose Load query and page opportunities when a matching property is connected and the button is available. This reads the returned query-page pairs for two finalized, equal-size web search periods. The browser connection can load data directly from Google. Filter by your own brand terms and review overlapping pages or pairs that lost clicks. Missing pairs are not zero, and the report does not infer a cause or estimate search volume." },
      {
        "title": "Read GA4 separately",
        "body": "Use the selected Analytics property for site activity. GA4 metrics are not Google rankings, and totals need not equal Search Console clicks. If no property is connected, treat that data as unavailable."
      }
    ]
  },
];

export const docsGroups = [
  {
    "id": "start",
    "title": "Start here",
    "ar": "ابدأ من هون",
    "description": "Set up your first audit and find your way around the workspace.",
    "slugs": [
      "getting-started",
      "projects-and-audits",
      "troubleshooting"
    ]
  },
  {
    "id": "reports",
    "title": "Audits & reports",
    "ar": "الفحص والتقارير",
    "description": "Understand the score, verify an issue, and turn evidence into a fix.",
    "slugs": [
      "audit-v2",
      "measurements",
      "aeo-aio",
      "reports-and-prompts",
      "technical-review-tools"
    ]
  },
  {
    "id": "search",
    "title": "Search & competitors",
    "ar": "البحث والمنافسين",
    "description": "Work with saved search results, backlink evidence, and your connected Google properties.",
    "slugs": [
      "search-rankings",
      "google-integrations",
      "local-search"
    ]
  },
  {
    "id": "tools",
    "title": "Content & testing tools",
    "ar": "أدوات المحتوى والاختبار",
    "description": "Review actual inputs before publishing a change.",
    "slugs": [
      "content-and-topics",
      "ecommerce-markup",
      "experiments-and-forecast",
      "html-and-chrome",
      "wordpress-repairs"
    ]
  },
  {
    "id": "integrations",
    "title": "Connections & account",
    "ar": "الربط والحساب",
    "description": "Connect a coding assistant, share a report, or review account access.",
    "slugs": [
      "developer-integrations",
      "account-and-security",
      "changelog"
    ]
  }
];

const guidesBySlug = new Map(articles.map(guide => [guide.slug, guide]));
export const docs = docsGroups.flatMap(group => group.slugs.map(slug => {
  const guide = guidesBySlug.get(slug);
  if (!guide) throw new Error(`Unknown docs guide: ${slug}`);
  return guide;
}));
