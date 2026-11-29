# SiteRadar Repair for WordPress

SiteRadar Repair runs in WordPress admin. Each repair targets an exact numeric record ID and replaces one stored title or excerpt with reviewed plain text. The plugin uses the site's own WordPress session and database. It makes no outbound HTTP requests and exposes no public or REST repair endpoint.

## Install and use

1. In the site's WordPress admin, open **Plugins → Add New Plugin → Upload Plugin**, upload `siteradar-repair.zip`, then install and activate **SiteRadar Repair**. For a manual install, copy the `siteradar-repair` directory into `wp-content/plugins` and activate it in WordPress.
2. Open **Tools → SiteRadar Repair**. Enter the exact numeric post or page ID from WordPress. Select **Title** or **Excerpt (posts only)**, enter the full replacement, and click **Preview replacement**. An empty replacement clears an excerpt.
3. Compare the original and replacement values in the preview and save the repair ID. Click **Apply replacement** within 15 minutes. **Applied and verified** means the plugin read back the exact saved replacement from the database. The preview belongs to the administrator who created it.
4. To undo the repair, enter its ID under **Look up repair**. Review the saved values, then click **Roll back to original**. **Rolled back and verified** means the plugin read back the exact original. Any signed-in user with both `manage_options` and `edit_post` for that record can roll back an applied repair.
5. A conflict means the repair state, targeted text, or guarded record metadata changed. The request preserves the intervening edit. For a stale apply, preview the current value again. For a stale rollback, review the current post in WordPress and decide whether a new repair is appropriate. Lookup shows journaled state. The verified labels appear only after successful apply or rollback read-back.

## Scope and requirements

- WordPress 6.2+, PHP 7.4+, the standard MySQL/MariaDB WordPress database driver, InnoDB, and `utf8mb4` title and excerpt columns. Activate on each site individually on multisite.
- Supports titles on built-in posts and pages and excerpts on built-in posts, in Published, Scheduled, Draft, Pending, or Private status. The form accepts an exact positive numeric ID and a single field per operation.
- Titles are limited to a single line of 300 UTF-8 bytes. Excerpts allow LF line breaks and up to 4,000 UTF-8 bytes. The form converts browser CRLF line endings to LF before preview. Stored originals must also fit the plain-text rules for exact rollback. Markup delimiters, shortcode and template delimiters, control characters, and common bidi formatting controls are rejected. A legacy empty title may be restored.
- The plugin's queries select the targeted field and limited record metadata. WordPress core may load the post internally to resolve `edit_post`. The plugin keeps post content out of its preview, journal, and writes.
- Each mutation changes one post column and advances its journal record atomically. The database guard checks exact field bytes and a fingerprint of type, status, author, parent, slug, and creation and modification timestamps. Same-value cycles, body-only writes that leave all guarded metadata identical, and unsaved editor changes are outside the guard.
- The narrow database update skips normal WordPress save hooks, revision creation, and modification timestamp updates. It invalidates the WordPress post and query caches. Page caches, external indexes, and systems that depend on save hooks may require their own refresh.
- The per-site `siteradar_repairs` table retains original and replacement values for applied and rolled-back repairs. Expired previews are pruned when another preview is created. Deactivation preserves the journal. Keep repair IDs for later lookup.

## Scoped tests

Run the standalone validation test from the repository root.

```sh
php integrations/wordpress/tests/validation.php
```

Activate the plugin on a disposable WordPress installation with a supported database and run the integration test from that installation.

```sh
wp eval-file /absolute/path/to/integrations/wordpress/tests/wordpress.php
```

The integration test uses real WordPress capabilities, nonces, post records, and database writes. It creates and cleans up its own fixtures.
