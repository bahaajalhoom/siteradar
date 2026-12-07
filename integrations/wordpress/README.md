# SiteRadar Repair for WordPress

SiteRadar Repair runs in WordPress admin. Each repair targets an exact numeric post or page ID and replaces one stored title, excerpt, or supported SEO field with reviewed plain text. The plugin uses the site's own WordPress session and database. It makes no outbound HTTP requests and exposes no public or REST repair endpoint.

## Install and use

1. In the site's WordPress admin, open **Plugins → Add New Plugin → Upload Plugin**, upload `siteradar-repair.zip`, then install and activate **SiteRadar Repair**. For a manual install, copy the `siteradar-repair` directory into `wp-content/plugins` and activate it in WordPress.
2. Open **Tools → SiteRadar Repair**. Enter the exact numeric post or page ID from WordPress. Select **Title**, **Excerpt (posts only)**, or the **SEO metadata** field for the active provider. Enter the full replacement and click **Preview replacement**. An empty replacement clears an excerpt.
3. Compare the original and replacement values in the preview and save the repair ID. Click **Apply replacement** within 15 minutes. **Applied and verified** means the plugin read back the exact saved replacement from the database. The preview belongs to the administrator who created it.
4. To undo the repair, enter its ID under **Look up repair**. Review the saved values, then click **Roll back to original**. **Rolled back and verified** means the plugin read back the exact original. Any signed-in user with both `manage_options` and `edit_post` for that record can roll back an applied repair.
5. A conflict means the repair state, targeted text, or guarded record metadata changed. The request preserves the intervening edit. For a stale apply, preview the current value again. For a stale rollback, review the current post in WordPress and decide whether a new repair is appropriate. Lookup shows journaled state. The verified labels appear only after successful apply or rollback read-back.

## Scope and requirements

- WordPress 6.2+, PHP 7.4+, the standard MySQL/MariaDB WordPress database driver, InnoDB, and `utf8mb4` title and excerpt columns. Activate on each site individually on multisite.
- Supports titles on built-in posts and pages and excerpts on built-in posts, in Published, Scheduled, Draft, Pending, or Private status. The form accepts an exact positive numeric ID and a single field per operation.
- Titles are limited to a single line of 300 UTF-8 bytes. Excerpts allow LF line breaks and up to 4,000 UTF-8 bytes. The form converts browser CRLF line endings to LF before preview. Stored originals must also fit the plain-text rules for exact rollback. Markup delimiters, shortcode and template delimiters, control characters, and common bidi formatting controls are rejected. A legacy empty title may be restored.
- The plugin's queries select the targeted field and limited record metadata. WordPress core may load the post internally to resolve `edit_post`. The plugin keeps post content out of its preview, journal, and writes.
- Each mutation changes one post column or one existing post metadata value and advances its journal record atomically. The database guard checks exact field bytes and a fingerprint of type, status, author, parent, slug, and creation and modification timestamps. SEO repairs also guard the metadata key, row ID, and uniqueness. Same-value cycles on the same row, body-only writes that leave all guarded metadata identical, and unsaved editor changes are outside the guard.
- The narrow database update skips normal WordPress save and metadata hooks, revision creation, and modification timestamp updates. It invalidates the WordPress post and query caches and clears the post metadata cache for SEO repairs.
- The per-site `siteradar_repairs` table retains original and replacement values for applied and rolled-back repairs. Expired previews are pruned when another preview is created. Deactivation preserves the journal. Keep repair IDs for later lookup.

## SEO metadata

| Provider | SEO title | Meta description |
| --- | --- | --- |
| Yoast SEO | `_yoast_wpseo_title` | `_yoast_wpseo_metadesc` |
| Rank Math | `rank_math_title` | `rank_math_description` |

- Preview and apply require the selected provider to be loaded and reject simultaneous Yoast and Rank Math activation. Rollback remains available after a provider change if the original repair still passes its database and permission guards.
- A repair requires exactly one existing metadata row for the field. If the override is inherited, set a per-record override in the SEO plugin first. Duplicate rows, collation-equivalent keys with different spelling, and unsafe originals are rejected. An existing empty row can be restored.
- SEO replacements require one nonblank line. SEO titles allow 300 UTF-8 bytes and meta descriptions allow 4,000 UTF-8 bytes. Both originals and replacements reject SEO variables, serialized values, and the plain-text delimiters and controls described above.
- Canonical URLs, global templates, schema, and other metadata keys are outside the repair scope.
- **Applied and verified** and **Rolled back and verified** refer to the stored override. Yoast’s indexables may need a refresh because the update skips Yoast’s metadata hooks. Page caches and frontend filters can also affect the rendered title or description. Check the public output separately after refreshing the relevant index and caches.
- SEO repairs additionally require InnoDB and an `utf8mb4` `longtext` value column in the WordPress post metadata table. Existing SiteRadar journals work with the updated plugin.

## Editorial handoff (1.3.0)

Use Tools → SiteRadar Editorial. Paste the approved JSON from Content Editor. For Update, give the exact built-in post or page ID that matches the HTTPS target. For a new page, leave the ID blank. Inspect the converted draft and click **Approve and save draft**.

The normal WordPress permissions apply. Preview expires after 15 minutes and is scoped to its creator. A stale existing page requires a new preview. The original is not updated. The approved operation creates a separate draft only; review Markdown formatting in the editor. A proposed description appears in SiteRadar editorial notes, not in Yoast or Rank Math. The exact same handoff will not create another draft; if the result is unclear, check drafts instead of retrying with an altered file. Use the WordPress Trash action to discard a draft. No outbound request, automatic publish, or recurring campaign is created.

## Publication status (1.3.0)

Use the ID shown on draft import in **Tools → SiteRadar Editorial → Check publication status**. It reports the native WordPress state and scheduled UTC time. A passed schedule is not publication. Confirm scheduling for a new page in the WordPress editor, and verify a published permalink signed out. A working copy for an existing page is not a replacement for the original. The status check never writes a post or changes its schedule.

## Approve a native WordPress schedule (1.4.0)

**Tools → SiteRadar Editorial → Schedule a new SiteRadar page** previews an imported new-page draft at a UTC time between 5 minutes and 90 days away. Confirm the exact draft and time. WordPress queues publication; in its editor return the page to Draft before the scheduled time to cancel. Existing page copies are ineligible and edits require a fresh preview. No SiteRadar worker is involved.

## Scoped tests

Run the standalone validation test from the repository root.

```sh
php integrations/wordpress/tests/validation.php
```

Activate the plugin on a disposable WordPress installation with a supported database and run the integration test from that installation.

```sh
wp eval-file /absolute/path/to/integrations/wordpress/tests/wordpress.php
```

The integration test uses real WordPress capabilities, nonces, post records, and database writes. It creates and cleans up its own fixtures. Run it with neither provider, Yoast only, Rank Math only, and both providers to cover the supported paths and provider errors.

The separate editorial test is `wp eval-file /absolute/path/to/integrations/wordpress/tests/wordpress-editorial.php`. It runs on an isolated WordPress test setup and exercises draft-only writes, stale approvals and duplicate handling.
