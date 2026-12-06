# SiteRadar: first 50% milestone

This tracks the 27 features in the requested backlog. A feature counts here if a usable first version exists, not if every automation, provider or production scale capability is complete. 14 of 27 is 52%. Planning, partial tracks and unverified integrations do not count.

## 14 usable first versions

| Feature | What exists | Boundary |
|---|---|---|
| AI Citation Gap | Compare captured answers for citations to competitors and to your domain. | Only complete supplied citation lists support a negative. |
| Keyword Explorer | Explore saved ranking evidence and import real monthly volume, difficulty and CPC. Compare metrics within one market and provider. | No inferred volumes or comparison of CPC across currencies. |
| Backlink Intelligence | Inspect saved backlink observations, compare imported evidence, search and filter last-seen and later-absent observations. | A later absence is not proof of permanent link loss. |
| Content Gap | Compare your topic inventory against up to three competitor inventories, with links to supplied evidence. | No site-wide or semantic coverage claim. |
| Keyword Cannibalization | Flag overlapping ranking pages and switches between comparable saved SERP observations. | Signals for review, not proof of competition or causality. |
| Content Decay | Compare clicks, impressions and position across equal finalized Search Console windows. | Search Console coverage applies. The tool does not infer the cause of a decline. |
| Content Editor | Review title, description, Markdown heading outline and sentence-length hints while editing. | Draft stays in the tab; it will not publish changes. |
| SERP History | Review comparable saved ranking snapshots and distinguish unavailable or incomplete evidence. | Only saved observations are included. |
| Log File Analyzer | Review requests from recognized crawler User-Agent strings in local Apache or Nginx combined logs. | Unverified crawler identity, no upload and no claim of indexing. |
| Security Audit | Review pasted HTTP response headers and cookie attributes with redacted evidence. | Passive configuration review only, not a penetration test or assurance score. |
| SEO A/B Testing | Analyze test and control CTR changes from real counts in matched time windows. | It analyzes evidence; does not split traffic, claim statistical significance, or attribute causality. |
| MCP Server | Connect through OAuth to read projects and audits, create a project, and queue an authorized scan. | ChatGPT setup confirmed by the owner; other client callback types were server-tested, not end-to-end with real accounts. |
| Browser Extension | Install an unpacked Chrome test build for on-demand rendered-page checks. | Active tab only. No upload or full site crawl; not in the Chrome Web Store. |
| Custom Audit Rules | Apply bounded tag and attribute count rules to supplied HTML in the browser; import and export the rules. | Checks pasted source only; no scripts run and no automatic repeat. |

## 13 remaining or partial

1. AI Prompt Tracker: captured evidence and one optional Google AI Mode request exist; recurring multi-engine collection is pending.
2. AI Brand Monitoring: exact mentions in captured answers exist; recurring coverage and alerts are pending.
3. AI Sentiment Analysis: quote-backed manual review exists; automated tone analysis is pending.
4. Auto SEO Repair: repair briefs, targeted rescans and a WordPress workflow exist; general automatic repair is pending.
5. Topical Authority: no validated authority metric; current topic grouping is not authority.
6. Local SEO: saved location-specific organic rank is not local or Maps coverage.
7. GeoGrid Tracker.
8. E-commerce SEO.
9. Uptime Monitoring.
10. Visual Monitoring.
11. Traffic Forecast.
12. Competitor Alerts.
13. Public API: the remote MCP is not counted a second time as a public API.

The milestone is a frontend release. It does not restart the backend, add paid providers, or change data storage.
