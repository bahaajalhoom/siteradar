<?php

namespace SiteRadar\WordPress;

if (!defined('ABSPATH')) { exit; }

const EDITORIAL_SCREEN = 'siteradar-editorial';
const EDITORIAL_MAX_BYTES = 300000;

function register_editorial_screen(): void
{
    add_management_page('SiteRadar Editorial', 'SiteRadar Editorial', 'manage_options', EDITORIAL_SCREEN,
        __NAMESPACE__ . '\\render_editorial_screen');
}

function editorial_error(string $code, string $message): \WP_Error
{
    return new \WP_Error($code, $message);
}

function editorial_url(string $raw): ?array
{
    if (strlen($raw) > 2048 || preg_match('/[\x00-\x20\x7f]/', $raw)) {
        return null;
    }
    $parts = wp_parse_url($raw);
    if (!is_array($parts) || ($parts['scheme'] ?? '') !== 'https' || empty($parts['host']) ||
        isset($parts['user']) || isset($parts['pass']) || isset($parts['fragment'])) {
        return null;
    }
    $host = strtolower($parts['host']);
    $port = isset($parts['port']) ? (int) $parts['port'] : 443;
    $path = rtrim($parts['path'] ?? '/', '/') ?: '/';
    return [ $host . ':' . $port, $path, $parts['query'] ?? '' ];
}

function editorial_plain(string $value): string
{
    // Never turn pasted Markdown links, shortcodes, blocks, or HTML into active content.
    return str_replace(['[', ']'], ['&#91;', '&#93;'], esc_html($value));
}

function editorial_html(string $body): string
{
    $output = [];
    foreach (preg_split('/\n\s*\n/', trim($body)) ?: [] as $block) {
        if (preg_match('/^(#{1,6})[ \t]+([^\n]+)$/u', $block, $heading)) {
            $level = strlen($heading[1]);
            $output[] = '<h' . $level . '>' . editorial_plain(trim($heading[2])) . '</h' . $level . '>';
        } else {
            $output[] = '<p>' . str_replace("\n", "<br>\n", editorial_plain($block)) . '</p>';
        }
    }
    return implode("\n\n", $output);
}

function editorial_package(string $raw)
{
    if ($raw === '' || strlen($raw) > EDITORIAL_MAX_BYTES) {
        return editorial_error('size', 'Paste a SiteRadar JSON handoff under 300 KB.');
    }
    $data = json_decode($raw, true, 16);
    if (!is_array($data) || ($data['schema'] ?? '') !== 'siteradar-editorial-handoff-v1' ||
        ($data['kind'] ?? '') !== 'manual_editorial_handoff' || !is_array($data['brief'] ?? null) ||
        !is_array($data['draft'] ?? null) || !is_array($data['manualChecks'] ?? null)) {
        return editorial_error('package', 'This is not a SiteRadar editorial handoff.');
    }
    $brief = $data['brief'];
    $draft = $data['draft'];
    $checks = $data['manualChecks'];
    foreach (['scope','facts','editorial'] as $check) {
        if (($checks[$check] ?? false) !== true) {
            return editorial_error('review', 'Finish all review confirmations in the SiteRadar editor first.');
        }
    }
    $action = $brief['action'] ?? '';
    if (!in_array($action, ['create','update'], true)) {
        return editorial_error('scope', 'Only create or update decisions can be imported.');
    }
    $home = editorial_url(home_url('/'));
    $website = is_string($brief['website'] ?? null) ? editorial_url($brief['website']) : null;
    $target = is_string($brief['target'] ?? null) ? editorial_url($brief['target']) : null;
    if (!$home || !$website || $website[0] !== $home[0] ||
        ($action === 'update' && !$target) || (!empty($brief['target']) && (!$target || $target[0] !== $home[0]))) {
        return editorial_error('scope', 'The handoff must target this WordPress site over HTTPS.');
    }
    foreach (['title' => 300,'description' => 4000,'body' => 240000] as $key => $limit) {
        $value = $draft[$key] ?? null;
        if (!is_string($value) || trim($value) === '' || strlen($value) > $limit ||
            preg_match('/[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f]/', $value)) {
            return editorial_error('draft', 'The draft title, description, or body is invalid or too long.');
        }
    }
    $title = sanitize_text_field($draft['title']);
    $description = sanitize_text_field($draft['description']);
    $body = str_replace(["\r\n","\r"], "\n", $draft['body']);
    if ($title === '' || $description === '') {
        return editorial_error('draft', 'Put plain text in the draft title and description.');
    }
    return [
        'action' => $action, 'target' => $target, 'title' => $title, 'description' => $description,
        'body' => editorial_html($body), 'hash' => hash('sha256', wp_json_encode([$action, $website, $target, $title, $description, $body])),
    ];
}

function editorial_post_type(array $package, int $id)
{
    if ($package['action'] === 'create') {
        if ($id) { return editorial_error('scope', 'Leave the original ID blank for a new page.'); }
        $type = 'page';
        $fingerprint = '';
    } else {
        $post = $id ? get_post($id) : null;
        if (!$post || !in_array($post->post_type, ['post','page'], true) ||
            !in_array($post->post_status, ['publish','private','draft','pending','future'], true) || !current_user_can('edit_post',$id)) {
            return editorial_error('scope', 'Choose an existing built-in post or page you can edit.');
        }
        $permalink = get_permalink($post);
        if (!$permalink || editorial_url($permalink) !== $package['target']) {
            return editorial_error('scope', 'The entered post does not match the exact target in the handoff.');
        }
        $type = $post->post_type;
        $fingerprint = hash('sha256', wp_json_encode([$post->post_title,$post->post_content,$post->post_status,$post->post_modified_gmt]));
    }
    $type_info = get_post_type_object($type);
    if (!$type_info || !current_user_can($type_info->cap->create_posts)) {
        return editorial_error('forbidden', 'You do not have permission to create this draft.');
    }
    return ['type'=>$type,'fingerprint'=>$fingerprint];
}

function editorial_submission(array $input, string $method)
{
    if (!can_manage_repairs()) { return forbidden(); }
    if ($method !== 'POST') { return editorial_error('method','Use the editorial admin form.'); }
    $input = wp_unslash($input);
    $op = $input['operation'] ?? '';
    if ($op === 'schedule_preview' || $op === 'schedule_commit') { return editorial_schedule_request($input,$op); }
    if ($op === 'status') {
        if (!is_string($input['_wpnonce'] ?? null) || !wp_verify_nonce($input['_wpnonce'],'sr-editorial-status')) {
            return editorial_error('nonce','The status security check failed.');
        }
        $id = parse_post_id($input['draft_id'] ?? null);
        return $id ? editorial_status($id) : editorial_error('status','Enter a valid SiteRadar draft ID.');
    }
    if ($op === 'preview') {
        if (!is_string($input['_wpnonce'] ?? null) || !wp_verify_nonce($input['_wpnonce'],'sr-editorial-preview')) {
            return editorial_error('nonce','The preview security check failed.');
        }
        $raw = $input['handoff'] ?? null;
        $rawId = $input['original_id'] ?? '';
        $id = $rawId === '' ? 0 : parse_post_id($rawId);
        if (!is_string($raw) || $id === null) { return editorial_error('package','Enter the handoff and a valid original ID.'); }
        $package = editorial_package($raw);
        if (is_wp_error($package)) { return $package; }
        $record = editorial_post_type($package,$id);
        if (is_wp_error($record)) { return $record; }
        $ticket = str_replace('-', '', wp_generate_uuid4());
        if (!set_transient('sr_editorial_' . $ticket, ['owner'=>get_current_user_id(),'origin_id'=>$id,'data'=>$package,'record'=>$record], 15 * MINUTE_IN_SECONDS)) {
            return editorial_error('preview','Could not save a temporary preview.');
        }
        return ['phase'=>'preview','ticket'=>$ticket,'data'=>$package,'origin_id'=>$id,'type'=>$record['type']];
    }
    $ticket = $input['ticket'] ?? '';
    if ($op !== 'draft' || !is_string($ticket) || !preg_match('/^[0-9a-f]{32}$/D',$ticket) ||
        !is_string($input['_wpnonce'] ?? null) || !wp_verify_nonce($input['_wpnonce'],'sr-editorial-draft:' . $ticket)) {
        return editorial_error('nonce','The approval security check failed.');
    }
    $key = 'sr_editorial_' . $ticket;
    $preview = get_transient($key);
    if (!is_array($preview) || $preview['owner'] !== get_current_user_id()) {
        return editorial_error('preview','The preview expired or belongs to another administrator. Preview the file again.');
    }
    $package = $preview['data'];
    $record = editorial_post_type($package, $preview['origin_id']);
    if (is_wp_error($record)) { return $record; }
    if ($record !== $preview['record']) {
        return editorial_error('conflict','The original page changed after preview. Review a fresh preview.');
    }

    // Keep the unique reservation immutable; a separate option records the result.
    // INSERT IGNORE makes the WordPress option-name uniqueness guard atomic.
    global $wpdb;
    $lock = 'sr_editorial_draft_' . $package['hash'];
    $reserved = $wpdb->query($wpdb->prepare('INSERT IGNORE INTO %i (option_name, option_value, autoload) VALUES (%s,%s,%s)',
        $wpdb->options, $lock, 'reserved', 'no'));
    if ($reserved !== 1) {
        $existing = get_option($lock . '_post', '');
        if (is_scalar($existing) && ctype_digit((string) $existing) && current_user_can('edit_post',(int)$existing) &&
            get_post_status((int)$existing) === 'draft') {
            delete_transient($key);
            return ['phase'=>'saved','post_id'=>(int)$existing,'existing'=>true];
        }
        return editorial_error('duplicate','This handoff was already processed or interrupted. Check existing drafts before retrying.');
    }
    try {
        $post_id = wp_insert_post(wp_slash([
            'post_type'=>$record['type'], 'post_status'=>'draft', 'post_title'=>$package['title'],
            'post_content'=>$package['body'], 'post_author'=>get_current_user_id(),
            'comment_status'=>'closed','ping_status'=>'closed',
            'meta_input'=>['_siteradar_meta_description'=>$package['description'],'_siteradar_editorial_original'=>$preview['origin_id']],
        ]), true, false);
        if (is_wp_error($post_id) || !$post_id) {
            $wpdb->delete($wpdb->options, ['option_name'=>$lock], ['%s']);
            return editorial_error('save','WordPress could not save this draft.');
        }
        update_option($lock . '_post', (string) $post_id, false);
        delete_transient($key);
        if (get_post_status($post_id) !== 'draft') {
            return editorial_error('verify','WordPress did not return a draft status. Inspect the saved item before taking any other action.');
        }
        return ['phase'=>'saved','post_id'=>(int)$post_id,'existing'=>false];
    } catch (\Throwable $error) {
        // Keep the lock on an ambiguous write; retrying must not create a second draft.
        return editorial_error('save','The draft write did not finish cleanly. Check WordPress drafts.');
    }
}

function render_editorial_screen(): void
{
    if (!can_manage_repairs()) { wp_die(esc_html(forbidden()->get_error_message()), '', ['response'=>403]); }
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $result = $method === 'POST' ? editorial_submission($_POST,$method) : null;
    $url = admin_url('tools.php?page=' . EDITORIAL_SCREEN);
    ?>
    <div class="wrap">
      <h1>SiteRadar Editorial</h1>
      <p>Import an approved draft package from SiteRadar. This creates a separate WordPress draft. It does not publish or update the original page.</p>
      <?php if (is_wp_error($result)) : ?>
        <div class="notice notice-error"><p><?php echo esc_html($result->get_error_message()); ?></p></div>
      <?php elseif (is_array($result) && $result['phase'] === 'saved') : ?>
        <div class="notice notice-success"><p><?php echo $result['existing'] ? 'This draft already exists.' : 'Saved as a draft.'; ?>
          <a href="<?php echo esc_url(get_edit_post_link($result['post_id'], 'raw')); ?>">Open draft #<?php echo esc_html((string) $result['post_id']); ?></a></p></div>
      <?php elseif (is_array($result) && $result['phase'] === 'scheduled') : ?>
        <div class="notice notice-success"><p>WordPress queued page #<?php echo esc_html((string)$result['post_id']); ?> for <?php echo esc_html(gmdate('Y-m-d H:i',$result['at'])); ?> UTC. It is not published yet. To cancel, return it to Draft in the WordPress editor before it runs.</p></div>
      <?php elseif (is_array($result) && $result['phase'] === 'schedule_preview') : ?>
        <h2>Review scheduled publication</h2>
        <p>New page #<?php echo esc_html((string)$result['id']); ?> · <?php echo esc_html($result['title']); ?> · <?php echo esc_html(gmdate('Y-m-d H:i',$result['at'])); ?> UTC</p>
        <pre style="max-height:240px;overflow:auto;white-space:pre-wrap"><?php echo esc_html($result['body']); ?></pre>
        <p>Review the full page in WordPress before approving. The preview above is escaped source, not a rendered page.</p>
        <p><a href="<?php echo esc_url(get_edit_post_link($result['id'],'raw')); ?>">Open draft in the WordPress editor</a></p>
        <form method="post" action="<?php echo esc_url($url); ?>">
          <input type="hidden" name="operation" value="schedule_commit">
          <input type="hidden" name="ticket" value="<?php echo esc_attr($result['ticket']); ?>">
          <?php wp_nonce_field('sr-editorial-schedule-commit:'.$result['ticket'],'_wpnonce',false); ?>
          <p><label><input name="approve_schedule" type="checkbox" value="1" required> I approve WordPress publishing this new page at the stated UTC time.</label></p>
          <p><button type="submit" class="button button-primary">Approve WordPress schedule</button></p>
        </form>
      <?php elseif (is_array($result) && $result['phase'] === 'status') : ?>
        <div class="notice notice-info">
          <p><strong>#<?php echo esc_html((string) $result['post_id']); ?> <?php echo esc_html($result['title']); ?>:</strong>
            <?php echo esc_html($result['state']); ?><?php if ($result['scheduled_utc']) { echo ' · ' . esc_html($result['scheduled_utc']) . ' UTC'; } ?></p>
          <?php if ($result['separate_copy']) : ?><p>This is a separate copy for updating an existing page. Publishing this copy will not update the original URL.</p><?php endif; ?>
          <?php if ($result['public_candidate']) : ?>
            <p><a href="<?php echo esc_url($result['public_candidate']); ?>">Open permalink</a>. Check the URL while signed out; WordPress status does not prove public access or indexing.</p>
          <?php endif; ?>
          <?php if ($edit_link = get_edit_post_link($result['post_id'],'raw')) : ?><p><a href="<?php echo esc_url($edit_link); ?>">Open in WordPress editor</a></p><?php endif; ?>
        </div>
      <?php elseif (is_array($result) && $result['phase'] === 'preview') : ?>
        <h2>Preview draft</h2>
        <p>This will save a separate <?php echo esc_html($result['type']); ?> draft. Original ID: <?php echo esc_html((string) $result['origin_id']); ?> (0 means new).</p>
        <p><strong>Title:</strong> <?php echo esc_html($result['data']['title']); ?></p>
        <p><strong>Proposed meta description:</strong> <?php echo esc_html($result['data']['description']); ?> (stored as an editorial note, not applied to an SEO plugin).</p>
        <div style="max-height:360px;overflow:auto;border:1px solid #aaa;padding:12px">
          <?php echo wp_kses($result['data']['body'], array_fill_keys(['p','br','h1','h2','h3','h4','h5','h6'], [])); ?>
        </div>
        <form method="post" action="<?php echo esc_url($url); ?>">
          <input type="hidden" name="operation" value="draft">
          <input type="hidden" name="ticket" value="<?php echo esc_attr($result['ticket']); ?>">
          <?php wp_nonce_field('sr-editorial-draft:' . $result['ticket'],'_wpnonce',false); ?>
          <p><button type="submit" class="button button-primary">Approve and save draft</button></p>
        </form>
      <?php endif; ?>
      <h2>Schedule a new SiteRadar page</h2>
      <p>Only new pages imported as drafts can be queued here. An existing page's working copy is excluded. WordPress owns the schedule; a SiteRadar checklist pause does not cancel it.</p>
      <form method="post" action="<?php echo esc_url($url); ?>">
        <input type="hidden" name="operation" value="schedule_preview">
        <?php wp_nonce_field('sr-editorial-schedule-preview','_wpnonce',false); ?>
        <p><label>New SiteRadar draft ID <input name="draft_id" type="text" inputmode="numeric" required></label></p>
        <p><label>Publish at (UTC) <input name="schedule_utc" type="datetime-local" required></label></p>
        <button type="submit" class="button">Preview WordPress schedule</button>
      </form>
      <h2>Check publication status</h2>
      <p>Enter the ID shown after import. This is a read-only check. To schedule a new page, review it and confirm the schedule in the WordPress editor. Changing a SiteRadar checklist does not cancel a WordPress schedule.</p>
      <form method="post" action="<?php echo esc_url($url); ?>">
        <input type="hidden" name="operation" value="status">
        <?php wp_nonce_field('sr-editorial-status','_wpnonce',false); ?>
        <label for="sr-editorial-status-id">SiteRadar draft ID</label>
        <input id="sr-editorial-status-id" type="text" inputmode="numeric" name="draft_id" required>
        <button type="submit" class="button">Check WordPress status</button>
      </form>
      <h2>Import a handoff</h2>
      <form method="post" action="<?php echo esc_url($url); ?>">
        <input type="hidden" name="operation" value="preview">
        <?php wp_nonce_field('sr-editorial-preview','_wpnonce',false); ?>
        <p><label for="sr-editorial-origin-id">Original post or page ID (updates only)</label><br>
          <input id="sr-editorial-origin-id" type="text" inputmode="numeric" name="original_id"></p>
        <p><label for="sr-editorial-handoff">SiteRadar handoff JSON</label><br>
          <textarea id="sr-editorial-handoff" name="handoff" rows="12" cols="85" required></textarea></p>
        <p><button type="submit" class="button">Preview draft package</button></p>
      </form>
    </div>
    <?php
}


function register_editorial_notes(string $post_type, \WP_Post $post): void
{
    if (!in_array($post_type, ['post','page'], true) || !current_user_can('edit_post', $post->ID) ||
        get_post_meta($post->ID, '_siteradar_meta_description', true) === '') { return; }
    add_meta_box('siteradar-editorial-notes', 'SiteRadar editorial notes', __NAMESPACE__ . '\\render_editorial_notes', $post_type);
}

function render_editorial_notes(\WP_Post $post): void
{
    if (!current_user_can('edit_post', $post->ID)) { return; }
    $description = get_post_meta($post->ID, '_siteradar_meta_description', true);
    $original = (int) get_post_meta($post->ID, '_siteradar_editorial_original', true);
    echo '<p><strong>Proposed meta description:</strong> ' . esc_html((string) $description) . '</p>';
    echo '<p>This is a note for manual review and is not applied to your SEO plugin.</p>';
    if ($original && current_user_can('edit_post', $original)) {
        echo '<p><a href="' . esc_url(get_edit_post_link($original, 'raw')) . '">Open the original record</a></p>';
    }
}

/**
 * Read WordPress's own state for one SiteRadar draft without contacting its URL
 * or mutating the draft, the original, or any scheduled event.
 */
function editorial_status(int $id, ?int $now = null)
{
    if (!can_manage_repairs() || !current_user_can('edit_post', $id)) { return forbidden(); }
    $post = get_post($id);
    if (!$post || !in_array($post->post_type, ['post','page'], true) ||
        !metadata_exists('post', $id, '_siteradar_editorial_original') ||
        !metadata_exists('post', $id, '_siteradar_meta_description')) {
        return editorial_error('status','Choose a draft created through SiteRadar Editorial.');
    }
    $gmt = get_post_datetime($post, 'date', 'gmt');
    $at = $gmt ? $gmt->getTimestamp() : null;
    if ($post->post_status === 'future') {
        if ($at === null) {
            $state = 'Schedule time unavailable';
        } else {
            $state = $at <= ($now ?? time()) ? 'Scheduled time passed; still unpublished' : 'Scheduled in WordPress';
        }
    } else {
        $labels = [
            'draft'=>'Draft', 'pending'=>'Pending review', 'publish'=>'Published in WordPress',
            'private'=>'Private', 'trash'=>'In Trash',
        ];
        $state = $labels[$post->post_status] ?? 'Other WordPress status';
    }
    $original = (int) get_post_meta($id, '_siteradar_editorial_original', true);
    return [
        'phase'=>'status', 'post_id'=>$id, 'title'=>$post->post_title, 'state'=>$state,
        'separate_copy'=>$original > 0,
        'scheduled_utc'=>$post->post_status === 'future' && $gmt ? $gmt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i') : null,
        'public_candidate'=>$post->post_status==='publish' && $post->post_password==='' && is_post_publicly_viewable($post)
            ? get_permalink($post) : null,
    ];
}
