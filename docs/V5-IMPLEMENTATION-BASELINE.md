# SiteRadar v5 — implementation baseline and backlog

Baseline: web `bf00975` (Firebase Hosting), API `7f662d6` (Taqat), 2026-12-07. The public page build was verified previously. “Shipped” means an entry point and implementation are present, not that every provider or account was exercised. Production data and integrations were not used for this review. Public docs list customer-facing capabilities; this is an engineering inventory, not a public roadmap.

| Area in the spec | Current status | Implementation and test anchors |
|---|---|---|
| Audit v2, evidence, category scores, repair brief | Shipped; sample-dependent | API `server/audit-v2-run.ts`, `server/audit-v2-report.ts`, `lib/audit-v2.ts`; web `components/audit-v2-report.tsx`, `lib/audit-v2-prompt.ts`, `scripts/check-report-interface.mjs` |
| Crawling, scoped URLs, rendered indexing, Arabic/RTL checks | Shipped; configured bounds apply | API `server/worker.ts`, `lib/crawl-ledger.ts`, `server/audit-v2-technical.test.ts`, `server/arabic-checks.multipage.test.ts`; web `scripts/check-targeted-rescan.mjs`. Resumable crawls and template intelligence are not exposed. |
| Lighthouse and CrUX | Lighthouse shipped; CrUX provider-dependent | API `server/browser-audit.ts`, `server/audit-v2-field.ts`, `server/audit-v2-field.test.ts`; web Methodology in audit v2. Lab and field data remain separate. |
| GEO/AEO/AIO and AI visibility | Readiness shipped; measured AI visibility disabled in web release | API audit-v2 content/discovery and platform provider modules/tests; web `lib/release-flags.ts`. No claim of multi-engine live coverage. |
| Keywords and SERP research | Provider-dependent, with manual links and imported metrics | API `server/rankings.ts` and tests; web `components/search-insights.tsx`, `lib/search-insights.test.ts`. Keyword-to-URL workflow is partial. No volume, CPC or difficulty without imported/provider evidence. |
| Competitors | Provider-dependent for SERPs; own catalog shipped as disabled code | API `server/owned-organic-index.ts`; web `components/live-competitors.tsx`, `components/site-catalog-competitors.tsx`, competitor browser test. A local four-page catalog test is not production coverage. |
| Search Console / GA4 | Provider-dependent; local Search Console workflow is separate | API `server/google-search.ts`, `server/google-search.check.mjs`, `/api/pro/google/*`; web `components/google-search-panel.tsx`, `components/browser-search-console.tsx`. Current provider credentials and authenticated sync are unverified. |
| Backlinks and internal links | Partial, evidence-based | API `server/backlink-index.ts`, `server/archive-backlinks.ts`, `server/crawl-insights.ts` and tests; web `components/backlink-intelligence.tsx`, `components/public-backlink-index.tsx`. Archive requires input; no whole-web authority, commercial link database, or graph workflow. |
| Content editor, gap/coverage, local, commerce, experiments and forecast | Shipped as standalone input-driven tools | Web `app/content-editor`, `app/content-gap`, `app/topic-coverage`, `app/local-seo`, `app/local-rank-grid`, `app/ecommerce-seo`, `app/seo-experiment`, `app/traffic-forecast`. Imported/manual inputs are not live integrations. |
| HTML/WordPress repairs and drafts | HTML preview shipped; limited WordPress repair plugin; model drafts model-dependent | Web `lib/html-seo-repair.test.ts`, `integrations/wordpress/siteradar-repair`; API `server/seo-draft.ts` and tests. No cross-CMS deploy, campaign engine, or autonomous publish. |
| Scheduling and job reliability | Partial | API `server/monitoring.ts`, `server/worker-lease.ts` and tests, worker queue. Scheduled rescans are not full uptime/visual alerts; delivery, quotas, and production recovery are not verified. |
| Reports, MCP, client links | Shipped with scoped access; full agency workflow not present | API `server/client-reports.ts`, `server/mcp-tools.ts`, `server/mcp-oauth.test.ts`; web `components/pro-report-tools.tsx`, `app/report-api`, `app/mcp`. MCP is not CMS write access. |
| Authorization, request safety, backup | Partial | API `server/request-policy.test.ts`, `server/safe-fetch.test.ts`, `server/browser-proxy.test.ts`, `tests/admin-access.test.ts`, `tests/sqlite-backup.test.ts`. Local restore tool is tested with fixtures; production volume, offsite restore and complete tenant coverage are not certified. |
| Team/task/campaign/admin readiness | Partial baseline, not a released workflow suite | Owner accounts, report shares and limited admin/billing primitives in API; new permissions, workflows and billing controls require isolated staging and verified persistence. |

## Ordered backlog (implement P0 first)

| Phase | Change and dependencies | Acceptance, tests, and rollback |
|---|---|---|
| P0.1 | Make terminal job status accurate; stop/cancel preserves existing evidence and cannot overwrite a completed scan; expose source/timestamps and explicitly limited crawl coverage. | Test database state transitions (wrong owner, completed, cancel retry, interruption), legacy audit display, mobile/RTL live fixture and the build. Additive fields only; reverting the code requires no DB migration. |
| P0.2 | Verify operations in isolated staging: backup and restore including auth, scoped report keys and integration decryption; verify worker restart/provider error UI; expand read-only route checks. | Use disposable data, not production. Restore rehearsal and report its result, scope, and retention. Block live rollout if persistence/recovery remains unknown. |
| P1 | Add grouped actions, priority explanation, tasks and comparable baseline/finding deltas on top of the existing report; requires confirmed stable finding IDs and durable staging. | Trace each action to its finding and URLs. Golden comparison fixtures; flag new views off to roll back. |
| P2 | Expand GSC diagnosis, query-to-URL mapping and content refresh with separate GA4/SERP source context. | No inferred metrics or assumed causes; test mismatch, missing dates and access loss. Opt-in; old reports untouched. |
| P3 | Ship scoped proposal → preview → approval → apply → verify using supported WordPress fields first, then campaign limits. | Confirm authorization and dry-run old/stale inputs; fixture rollback and idempotent apply; default draft-only with kill switch. |
| P4 | Extend competitor/backlink provenance and multilingual tools; keep measured AI surfaces off until authorized provider data exists. | Proof of source/date/context; no visibility/ranking claims from readiness; provider sampling and disabled-state tests; flags as rollback. |
| P5 | Verify roles, client reporting, recurring workloads, limits/usage and operational recovery before scaling. | Tenant and ownership tests, backup rehearsal, quota and cancellation regression; staged migration and downgrade plan. |

The P0 slice must not announce unused provider features, add new data storage, re-enable hidden UI, or trigger a production redeploy by itself.

## Follow-up release gate, 2026-12-07

- P3 remains partial. The browser checklist supports limits, pause/stop and manual outcomes. SiteRadar Repair 1.3.0 reads native WordPress scheduled, overdue and published status for imported drafts. It does not change an existing URL, approve publication, run a campaign job or prove anonymous public access. Durable campaign state, delivery and automatic outcome verification are not enabled.
- P4 remains partial. Competitor CSV review can record user-supplied source, date and coverage and show observed URL pairs. This is not a live backlink index check; paid AI observations stay hidden. Provider, freshness and coverage acceptance tests are required before publishing new live claims.
- P5 production release requires isolated tenancy tests, durable storage, quotas, and independently verified recovery. A frontend deploy does not meet that gate.
- The v5 source specification defines P0–P5 only. Treat P6–P10 as unscoped until a follow-on roadmap identifies their outcomes and dependencies. Do not count checklist progress or mock/test results as completed production phases.

## Subsequent P3/P4 slices

- SiteRadar Repair 1.4.0 schedules new imported WordPress pages one at a time with explicit approval, UTC time and stale-content guard. It confirms a native WordPress scheduled event; cancel through WordPress. This does not enable a SiteRadar campaign worker, budgeting or autonomous publication across CMSes.
- Organic competitor movement uses source-matched saved samples with confirmation of provider, market, device, language and observed positions. Legacy data with incomplete provenance does not qualify. Live AI measurements remain disabled.

- P5 adds a point-in-time API status view, not a service-level monitor. Disposable backup, roles, report-access and lease checks do not constitute production recovery. Full P5 remains blocked by durable staging, verified restore, tenant roles and quotas/billing acceptance.

## No new API credentials or persistent platform storage

- P3: compare imported Search Console page observations over equal non-overlapping windows for campaign URLs. No automatic provider pull, persistent runner or cross-CMS deployment.
- P4: shortlist source-backed competitor backlink opportunities and download an editorial review locally; no outreach or live link checks. Hidden AI measurements are excluded.
- P5: export a redacted, aggregate report in the existing Branded report flow. No centralized team roles, client data store, recurring billing, quotas or historical service levels were enabled by this frontend release.
