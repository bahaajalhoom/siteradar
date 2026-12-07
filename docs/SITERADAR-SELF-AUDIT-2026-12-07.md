# SiteRadar self-audit triage · 2026-12-07 UTC

Source: saved SiteRadar Audit v2 brief (70 HTML pages, unknown whole-site coverage). This release rechecked only its referenced public URLs and did not change scoring logic, hidden AI visibility, customer data, or the backend.

| Rule | Verified decision |
| --- | --- |
| SEO-CANONICAL-INVALID-TARGET | The status utility was intentionally noindex but declared itself as a canonical. Removed the declaration without making the route indexable. Also stopped client reports and nested examples from inheriting an unrelated homepage canonical. |
| SEO-CANONICAL-MISSING | The example root deliberately has no canonical: it is marked noindex and is not a duplicate of the homepage. No change. A missing canonical on deliberately excluded utility pages can still appear as an informational notice. |
| SEO-HEADING-HIERARCHY-ISSUE | The example performance empty state jumped from H1 to H3. Use H2 in the performance section, including on live reports without a measurement. |
| SEO-H1-MISSING | The key-gated client report initially had only H2. The existing page title is now H1, with the report name as H2 after access. Authentication and indexing policy were left unchanged. |
| SEO-INDEX-NOINDEX | All 29 listed URLs are example, login/signup, key-gated client report, or status routes. Their exclusion is intentional and remains in effect. |
| AEO-ANSWER-LOW-RELEVANCE | Reviewed the homepage FAQ, search rankings guide and public audit guide. Improved direct answers on the homepage and public audit guide; the search guide's returned HTML did not reproduce the relevance warning with the same rule. Lexical matches do not prove semantic answer quality. |
| CONTENT-THIN-CANDIDATE | Five short task-focused tools already include relevant inputs and instructions; the checker removes headers before counting main text. Do not add filler simply to cross a token threshold. |
| CONTENT-PAGE-CLASSIFICATION | Inferred types and intent are review labels, not broken pages. A documentation guide can be informational; an `article` within a tool or landing page does not define the purpose of the whole page. No semantic-classification claims. |
| GEO-SCHEMA-VISIBLE-CONTENT-MISMATCH | The pricing WebPage name did not match its visible heading. Now both use the same product-specific title. |

Verification checks actual shipped HTML and regression fixtures. No claim of a new full crawl, a ranking gain or a search engine indexing decision.
