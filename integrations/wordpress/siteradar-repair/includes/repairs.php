<?php

namespace SiteRadar\WordPress;

if (!defined('ABSPATH')) {
    exit;
}

const PREVIEW_SECONDS = 900;

// Include record identity and ordinary WordPress edit markers in the guard.
// Keep body and non-target field values out of the repair queries and journal.
const POST_FINGERPRINT = "SHA2(CONCAT_WS('|', p.ID, HEX(p.post_type), HEX(p.post_status), p.post_author,
    p.post_parent, HEX(p.post_name), p.post_date, p.post_date_gmt, p.post_modified, p.post_modified_gmt), 256)";

function journal_table(): string
{
    global $wpdb;
    return $wpdb->prefix . 'siteradar_repairs';
}

function activate($network_wide): void
{
    global $wpdb;
    if ($network_wide) {
        wp_die('Activate SiteRadar Repair on each WordPress site individually.');
    }
    if (!$wpdb->has_cap('identifier_placeholders')) {
        wp_die('SiteRadar Repair requires WordPress 6.2 or later with the standard WordPress database driver.');
    }

    $created = $wpdb->query($wpdb->prepare(
        "CREATE TABLE IF NOT EXISTS %i (
            repair_id char(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            post_id bigint unsigned NOT NULL,
            owner_id bigint unsigned NOT NULL,
            field_name varchar(7) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            fingerprint char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            before_value blob NOT NULL,
            after_value blob NOT NULL,
            phase varchar(11) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            expires_at bigint unsigned NOT NULL,
            PRIMARY KEY (repair_id),
            KEY expiry (phase, expires_at)
        ) ENGINE=InnoDB",
        journal_table()
    ));
    if ($created === false || !storage_supported()) {
        wp_die('SiteRadar Repair requires InnoDB and utf8mb4 post title and excerpt columns. Check the database before activating.');
    }
}

function storage_supported(): bool
{
    global $wpdb;
    // The joined write must commit both rows atomically. A matching charset
    // makes conversion from the journal's exact UTF-8 bytes lossless.
    $matching_tables = $wpdb->get_var($wpdb->prepare(
        "SELECT COUNT(*) FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (%s, %s) AND ENGINE = 'InnoDB'",
        $wpdb->posts,
        journal_table()
    ));
    $matching_columns = $wpdb->get_var($wpdb->prepare(
        "SELECT COUNT(*) FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = %s
           AND COLUMN_NAME IN ('post_title', 'post_excerpt')
           AND DATA_TYPE IN ('text', 'mediumtext', 'longtext') AND CHARACTER_SET_NAME = 'utf8mb4'",
        $wpdb->posts
    ));
    return (string) $matching_tables === '2' && (string) $matching_columns === '2';
}

function storage_error(): \WP_Error
{
    return new \WP_Error('storage', 'Repair storage could not be used or verified. If you have a repair ID, keep it and check the record with Look up repair.');
}

function forbidden(): \WP_Error
{
    return new \WP_Error('forbidden', 'You need permission to manage site options and edit the exact post. Only the admin who created a preview can apply it.');
}

function can_manage_repairs(): bool
{
    return is_user_logged_in() && current_user_can('manage_options');
}

function can_edit_record(int $post_id): bool
{
    // Force the core meta capability to resolve the current post, even when
    // another writer changed its type, author, or status outside core APIs.
    wp_cache_delete($post_id, 'posts');
    return current_user_can('edit_post', $post_id);
}

function read_post(int $post_id, string $column): ?array
{
    global $wpdb;
    return $wpdb->get_row($wpdb->prepare(
        'SELECT p.post_type, p.post_status, HEX(p.%i) AS value_hex, ' . POST_FINGERPRINT . ' AS fingerprint
         FROM %i AS p WHERE p.ID = %d',
        $column,
        $wpdb->posts,
        $post_id
    ), ARRAY_A);
}

function preview(int $post_id, string $field, string $replacement)
{
    global $wpdb;
    if (!can_manage_repairs()) {
        return forbidden();
    }
    $column = column_for($field);
    if ($column === null || !valid_text($field, $replacement)) {
        return new \WP_Error('text', 'Enter a supported plain-text replacement within the displayed size limit.');
    }
    if (!storage_supported()) {
        return storage_error();
    }

    $post = read_post($post_id, $column);
    if ($wpdb->last_error !== '') {
        return storage_error();
    }
    if (!$post || !supports_record($post['post_type'], $post['post_status'], $field)) {
        return new \WP_Error('record', 'That ID and field do not identify a supported post or page.');
    }
    if (!can_edit_record($post_id)) {
        return forbidden();
    }
    if (!is_string($post['fingerprint']) || !preg_match('/\A[0-9a-f]{64}\z/', $post['fingerprint'])) {
        return storage_error();
    }
    $original = hex2bin($post['value_hex']);
    if ($original === false || !valid_text($field, $original, true)) {
        return new \WP_Error('original', 'The stored value is outside the supported plain-text limits, so a safe rollback cannot be prepared.');
    }
    if ($original === $replacement) {
        return new \WP_Error('unchanged', 'The replacement already matches the stored value.');
    }

    $now = time();
    $repair_id = bin2hex(random_bytes(16));
    $wpdb->query($wpdb->prepare(
        "DELETE FROM %i WHERE phase = 'preview' AND expires_at < %d",
        journal_table(),
        $now
    ));
    $saved = $wpdb->query($wpdb->prepare(
        "INSERT INTO %i (repair_id, post_id, owner_id, field_name, fingerprint, before_value, after_value, phase, expires_at)
         VALUES (%s, %d, %d, %s, %s, UNHEX(%s), UNHEX(%s), 'preview', %d)",
        journal_table(), $repair_id, $post_id, get_current_user_id(), $field, $post['fingerprint'],
        $post['value_hex'], bin2hex($replacement), $now + PREVIEW_SECONDS
    ));
    return $saved === 1 ? lookup($repair_id) : storage_error();
}

function lookup(string $repair_id)
{
    global $wpdb;
    if (!can_manage_repairs()) {
        return forbidden();
    }
    if (parse_repair_id($repair_id) === null) {
        return new \WP_Error('input', 'Enter a valid repair ID.');
    }
    $repair = $wpdb->get_row($wpdb->prepare(
        'SELECT repair_id, post_id, owner_id, field_name, fingerprint, phase, expires_at,
                HEX(before_value) AS before_hex, HEX(after_value) AS after_hex
         FROM %i WHERE repair_id = %s',
        journal_table(),
        $repair_id
    ), ARRAY_A);
    if ($wpdb->last_error !== '') {
        return storage_error();
    }
    if (!$repair) {
        return new \WP_Error('missing', 'That repair ID was not found. Expired previews are removed when new previews are created.');
    }
    if (!in_array($repair['phase'], ['preview', 'applied', 'rolled_back'], true)) {
        return storage_error();
    }
    $repair['post_id'] = (int) $repair['post_id'];
    if (!can_edit_record($repair['post_id']) ||
        ($repair['phase'] === 'preview' && (int) $repair['owner_id'] !== get_current_user_id())) {
        return forbidden();
    }

    $repair['before'] = hex2bin($repair['before_hex']);
    $repair['after'] = hex2bin($repair['after_hex']);
    if (!valid_text($repair['field_name'], $repair['before'], true) ||
        !valid_text($repair['field_name'], $repair['after']) || $repair['before'] === $repair['after']) {
        return storage_error();
    }
    return $repair;
}

function conflict(): \WP_Error
{
    return new \WP_Error('conflict', 'The post or repair state no longer matches the saved snapshot. This request left later edits in place. Look up the repair ID to review its recorded state.');
}

function transition(string $repair_id, string $operation)
{
    global $wpdb;
    if (!in_array($operation, ['apply', 'rollback'], true)) {
        return new \WP_Error('input', 'Choose a valid repair action.');
    }
    $repair = lookup($repair_id);
    if (is_wp_error($repair)) {
        return $repair;
    }
    $applying = $operation === 'apply';
    if ($applying && (int) $repair['owner_id'] !== get_current_user_id()) {
        return forbidden();
    }
    if (!storage_supported()) {
        return storage_error();
    }

    $from_phase = $applying ? 'preview' : 'applied';
    $to_phase = $applying ? 'applied' : 'rolled_back';
    $from_value = $applying ? 'before_value' : 'after_value';
    $to_value = $applying ? 'after_value' : 'before_value';
    $value_key = $applying ? 'after_hex' : 'before_hex';
    $now = time();
    $column = column_for($repair['field_name']);

    $updated = 0;
    if ($repair['phase'] === $from_phase) {
        if ($applying && (int) $repair['expires_at'] < $now) {
            return new \WP_Error('expired', 'This preview has expired. Create a fresh preview before applying.');
        }
        // InnoDB applies the field change and phase change in one guarded
        // statement. A competing write cannot pass a separate check/write gap.
        $updated = $wpdb->query($wpdb->prepare(
            'UPDATE %i AS p INNER JOIN %i AS j ON j.post_id = p.ID
             SET p.%i = CONVERT(j.%i USING utf8mb4), j.phase = %s
             WHERE j.repair_id = %s AND j.phase = %s AND j.field_name = %s
               AND j.fingerprint = ' . POST_FINGERPRINT . '
               AND CAST(p.%i AS BINARY) = j.%i
               AND (j.phase <> \'preview\' OR (j.owner_id = %d AND j.expires_at >= %d))',
            $wpdb->posts, journal_table(), $column, $to_value, $to_phase, $repair_id, $from_phase,
            $repair['field_name'], $column, $from_value, get_current_user_id(), $now
        ));
        if ($updated === false) {
            return storage_error();
        }
    }

    // Read both rows together. A retry only succeeds if the resulting exact
    // value is still present and the journal already reached the desired phase.
    $verified = $wpdb->get_var($wpdb->prepare(
        'SELECT j.repair_id FROM %i AS p INNER JOIN %i AS j ON j.post_id = p.ID
         WHERE j.repair_id = %s AND j.phase = %s AND j.fingerprint = ' . POST_FINGERPRINT . '
           AND CAST(p.%i AS BINARY) = UNHEX(%s)',
        $wpdb->posts, journal_table(), $repair_id, $to_phase, $column, $repair[$value_key]
    ));
    $verification_failed = $wpdb->last_error !== '';
    if ($updated > 0 || $verified === $repair_id) {
        wp_cache_delete($repair['post_id'], 'posts');
        wp_cache_delete('wp_get_archives', 'general');
        wp_cache_set_posts_last_changed();
    }
    if ($verification_failed) {
        return storage_error();
    }
    if ($verified !== $repair_id) {
        return conflict();
    }
    $repair['phase'] = $to_phase;
    $repair['verified'] = true;
    return $repair;
}
