<?php

namespace SiteRadar\WordPress;

if (!defined('ABSPATH')) {
    exit;
}

const SCREEN = 'siteradar-repair';

function register_screen(): void
{
    add_management_page('SiteRadar Repair', 'SiteRadar Repair', 'manage_options', SCREEN, __NAMESPACE__ . '\\render_screen');
}

function nonce_action(string $operation, string $repair_id = ''): string
{
    return 'siteradar-repair:' . $operation . ':' . $repair_id;
}

function handle_submission(array $input, string $method)
{
    if (!can_manage_repairs()) {
        return forbidden();
    }
    if ($method !== 'POST') {
        return new \WP_Error('method', 'Submit repairs using the WordPress admin form.');
    }
    $input = wp_unslash($input);
    $operation = $input['operation'] ?? null;
    if (!in_array($operation, ['preview', 'lookup', 'apply', 'rollback'], true)) {
        return new \WP_Error('input', 'Choose a valid repair action.');
    }

    $fields = $operation === 'preview'
        ? ['operation', '_wpnonce', 'post_id', 'field', 'replacement']
        : ['operation', '_wpnonce', 'repair_id'];
    if (count($input) !== count($fields) || array_diff_key($input, array_flip($fields))) {
        return new \WP_Error('input', 'The repair form contains unexpected or missing fields.');
    }
    $repair_id = $operation === 'preview' ? '' : parse_repair_id($input['repair_id']);
    if ($repair_id === null) {
        return new \WP_Error('input', 'Enter a valid repair ID.');
    }
    $nonce = $input['_wpnonce'];
    $target = in_array($operation, ['apply', 'rollback'], true) ? $repair_id : '';
    if (!is_string($nonce) || !wp_verify_nonce($nonce, nonce_action($operation, $target))) {
        return new \WP_Error('nonce', 'The form security check failed. Reopen the Tools screen and try again.');
    }

    if ($operation === 'lookup') {
        return lookup($repair_id);
    }
    if ($operation !== 'preview') {
        return transition($repair_id, $operation);
    }

    $id = parse_post_id($input['post_id']);
    $field = $input['field'];
    $replacement = $input['replacement'];
    if ($id === null || (column_for($field) === null && seo_field($field) === null) || !is_string($replacement)) {
        return new \WP_Error('input', 'Enter an exact numeric post ID, choose one field, and enter a replacement.');
    }
    // Browsers submit textarea newlines as CRLF. Preview the actual stored LF bytes.
    if ($field === 'excerpt') {
        $replacement = str_replace("\r\n", "\n", $replacement);
    }
    return preview($id, $field, $replacement);
}

function render_screen(): void
{
    if (!can_manage_repairs()) {
        wp_die(esc_html(forbidden()->get_error_message()), '', ['response' => 403]);
    }
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $result = $method === 'POST' ? handle_submission($_POST, $method) : null;
    $url = admin_url('tools.php?page=' . SCREEN);
    ?>
    <div class="wrap">
        <h1>SiteRadar Repair</h1>
        <?php if (is_wp_error($result)) : ?>
            <div class="notice notice-error"><p><?php echo esc_html($result->get_error_message()); ?></p></div>
        <?php elseif (is_array($result)) : ?>
            <?php render_repair($result, $url); ?>
        <?php endif; ?>

        <h2>Preview a replacement</h2>
        <form method="post" action="<?php echo esc_url($url); ?>">
            <input type="hidden" name="operation" value="preview">
            <?php wp_nonce_field(nonce_action('preview'), '_wpnonce', false); ?>
            <p><label for="siteradar-post-id">Post or page ID</label><br>
                <input id="siteradar-post-id" name="post_id" type="text" inputmode="numeric" pattern="[1-9][0-9]*" required></p>
            <p><label for="siteradar-field">Field</label><br>
                <select id="siteradar-field" name="field">
                    <option value="title">Title</option>
                    <option value="excerpt">Excerpt (posts only)</option>
                    <optgroup label="SEO metadata">
                        <?php foreach (SEO_FIELDS as $field => $seo) : ?>
                            <option value="<?php echo esc_attr($field); ?>"><?php echo esc_html($seo[2]); ?></option>
                        <?php endforeach; ?>
                    </optgroup>
                </select></p>
            <p><label for="siteradar-replacement">Replacement text</label><br>
                <textarea id="siteradar-replacement" name="replacement" rows="4" cols="65" aria-describedby="siteradar-limits"></textarea></p>
            <p id="siteradar-limits">Use plain text. Titles require a single line up to 300 UTF-8 bytes.
                Excerpts allow up to 4,000 UTF-8 bytes and can be cleared.
                SEO titles and descriptions require a single line, up to 300 and 4,000 UTF-8 bytes respectively.</p>
            <p>SEO repair requires an existing override and one active supported SEO plugin.
                Canonicals and SEO templates are outside this tool’s scope.</p>
            <button type="submit" class="button button-primary">Preview replacement</button>
        </form>

        <h2>Look up repair</h2>
        <form method="post" action="<?php echo esc_url($url); ?>">
            <input type="hidden" name="operation" value="lookup">
            <?php wp_nonce_field(nonce_action('lookup'), '_wpnonce', false); ?>
            <p><label for="siteradar-repair-id">Repair ID</label><br>
                <input id="siteradar-repair-id" name="repair_id" type="text" size="36" pattern="[0-9a-f]{32}" required></p>
            <button type="submit" class="button">Look up repair</button>
        </form>
    </div>
    <?php
}

function render_repair(array $repair, string $url): void
{
    $phase = $repair['phase'];
    $expired = (int) $repair['expires_at'] < time();
    $verified = $repair['verified'] ?? false;
    $seo = seo_field($repair['field_name']);
    $label = $seo[2] ?? ($repair['field_name'] === 'title' ? 'Title' : 'Excerpt');
    $status = [
        'preview' => $expired ? 'Preview expired' : 'Ready for review',
        'applied' => $verified ? 'Applied and verified' : 'Applied (recorded)',
        'rolled_back' => $verified ? 'Rolled back and verified' : 'Rolled back (recorded)',
    ];
    ?>
    <h2><?php echo esc_html($status[$phase]); ?></h2>
    <p>Post ID <strong><?php echo esc_html((string) $repair['post_id']); ?></strong> ·
        <?php echo esc_html($label); ?>
        <?php if ($seo !== null) : ?>
            (<code><?php echo esc_html($seo[1]); ?></code>)
        <?php endif; ?></p>
    <?php if ($seo !== null) : ?>
        <p>Verification covers the stored metadata. The SEO plugin’s index and page cache may need a refresh.</p>
    <?php endif; ?>
    <p>Repair ID <code><?php echo esc_html($repair['repair_id']); ?></code></p>
    <dl>
        <dt>Original value</dt>
        <dd><?php render_value($repair['before']); ?></dd>
        <dt>Replacement value</dt>
        <dd><?php render_value($repair['after']); ?></dd>
    </dl>
    <?php if ($phase === 'preview' && !$expired) : ?>
        <p>The preview expires after 15 minutes. Keep the repair ID to look up or roll back the change later.</p>
        <?php render_action($url, $repair['repair_id'], 'apply', 'Apply replacement'); ?>
    <?php elseif ($phase === 'applied') : ?>
        <?php render_action($url, $repair['repair_id'], 'rollback', 'Roll back to original'); ?>
    <?php endif;
}

function render_value(string $value): void
{
    if ($value === '') {
        echo '<p><em>Empty</em></p>';
        return;
    }
    // Double-encode entities so the display shows the literal stored text.
    echo '<pre style="white-space:pre-wrap;overflow-wrap:anywhere"><code>'
        . htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', true)
        . '</code></pre>';
}

function render_action(string $url, string $repair_id, string $operation, string $label): void
{
    ?>
    <form method="post" action="<?php echo esc_url($url); ?>">
        <input type="hidden" name="repair_id" value="<?php echo esc_attr($repair_id); ?>">
        <input type="hidden" name="operation" value="<?php echo esc_attr($operation); ?>">
        <?php wp_nonce_field(nonce_action($operation, $repair_id), '_wpnonce', false); ?>
        <button type="submit" class="button button-primary"><?php echo esc_html($label); ?></button>
    </form>
    <?php
}
