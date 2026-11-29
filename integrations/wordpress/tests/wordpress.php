<?php

// Run from a disposable WordPress installation with the plugin activated.
// wp eval-file /absolute/path/to/integrations/wordpress/tests/wordpress.php
if (PHP_SAPI !== 'cli' || !defined('ABSPATH')) {
    exit;
}

use function SiteRadar\WordPress\handle_submission;
use function SiteRadar\WordPress\nonce_action;
use function SiteRadar\WordPress\render_repair;

function siteradar_test_expect($expected, $actual, string $case): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($case . ': ' . print_r($actual, true));
    }
}

function siteradar_test_submit(string $operation, array $fields = [], bool $valid_nonce = true, string $method = 'POST')
{
    $id = in_array($operation, ['apply', 'rollback'], true) ? $fields['repair_id'] : '';
    $nonce = $valid_nonce ? wp_create_nonce(nonce_action($operation, $id)) : 'invalid';
    return handle_submission(wp_slash(['operation' => $operation, '_wpnonce' => $nonce] + $fields), $method);
}

function siteradar_test_error(string $code, $result): void
{
    siteradar_test_expect($code, is_wp_error($result) ? $result->get_error_code() : $result, 'expected error');
}

$original_user = get_current_user_id();
$admin = wp_insert_user(['user_login' => wp_generate_uuid4(), 'user_pass' => wp_generate_password(), 'role' => 'administrator']);
$editor = wp_insert_user(['user_login' => wp_generate_uuid4(), 'user_pass' => wp_generate_password(), 'role' => 'editor']);
$restricted = wp_insert_user(['user_login' => wp_generate_uuid4(), 'user_pass' => wp_generate_password(), 'role' => 'subscriber']);
$users = [$admin, $editor, $restricted];
$posts = [];
require_once ABSPATH . 'wp-admin/includes/user.php';

try {
    wp_set_current_user($admin);
    $body = '<!-- wp:paragraph --><p>Body must survive byte for byte.</p><!-- /wp:paragraph -->';
    $fixture = [
        'post_title' => 'Original &amp; title', 'post_excerpt' => 'Original excerpt',
        'post_content' => $body, 'post_type' => 'post', 'post_status' => 'publish',
        'post_name' => 'siteradar-' . wp_generate_uuid4(), 'post_author' => $admin,
    ];
    $id = wp_insert_post(wp_slash($fixture), true);
    if (is_wp_error($id)) {
        throw new RuntimeException($id->get_error_message());
    }
    $posts[] = $id;
    $read = static function () use ($wpdb, $id): array {
        return $wpdb->get_row($wpdb->prepare('SELECT * FROM %i WHERE ID = %d', $wpdb->posts, $id), ARRAY_A);
    };
    $original = $read();
    $patch = ['post_id' => (string) $id, 'field' => 'title', 'replacement' => "Exact café's \\ title 🌍"];
    siteradar_test_error('method', siteradar_test_submit('preview', $patch, true, 'GET'));
    siteradar_test_error('nonce', siteradar_test_submit('preview', $patch, false));
    siteradar_test_error('input', siteradar_test_submit('preview', $patch + ['post_content' => 'extra']));
    siteradar_test_error('input', siteradar_test_submit('preview', array_replace($patch, ['field' => 'post_content'])));
    siteradar_test_error('text', siteradar_test_submit('preview', array_replace($patch, ['replacement' => '<em>no</em>'])));
    siteradar_test_error('unchanged', siteradar_test_submit('preview', array_replace($patch, ['replacement' => $original['post_title']])));
    foreach ([0, $editor, $restricted] as $user) {
        wp_set_current_user($user);
        siteradar_test_error('forbidden', siteradar_test_submit('preview', $patch));
    }
    wp_set_current_user($admin);
    $preview = siteradar_test_submit('preview', $patch);
    siteradar_test_expect(false, is_wp_error($preview), 'preview succeeds');
    siteradar_test_expect($original['post_title'], $preview['before'], 'preview has exact original');
    siteradar_test_expect($patch['replacement'], $preview['after'], 'preview has exact replacement');
    siteradar_test_expect(false, array_key_exists('post_content', $preview), 'preview omits post body');
    siteradar_test_expect($original, $read(), 'preview leaves the entire post unchanged');

    $repair = ['repair_id' => $preview['repair_id']];
    ob_start();
    render_repair($preview, admin_url('tools.php?page=siteradar-repair'));
    $html = ob_get_clean();
    siteradar_test_expect(true, strpos($html, 'Original &amp;amp; title') !== false, 'preview renders stored entities literally');
    siteradar_test_expect(false, strpos($html, 'Body must survive') !== false, 'preview markup omits body');
    siteradar_test_error('conflict', siteradar_test_submit('rollback', $repair));
    $other = siteradar_test_submit('preview', array_replace($patch, ['replacement' => 'Competing title']));
    $nonce = wp_create_nonce(nonce_action('apply', $other['repair_id']));
    siteradar_test_error('nonce', handle_submission(['operation' => 'apply', '_wpnonce' => $nonce] + $repair, 'POST'));
    wp_set_current_user($editor);
    siteradar_test_error('forbidden', siteradar_test_submit('apply', $repair));
    $scoped_user = new WP_User($restricted);
    $scoped_user->add_cap('manage_options');
    wp_set_current_user($restricted);
    siteradar_test_error('forbidden', siteradar_test_submit('preview', $patch));
    siteradar_test_error('forbidden', siteradar_test_submit('lookup', $repair));
    wp_set_current_user($admin);
    get_post($id); // Populate WordPress's post cache before applying.
    $applied = siteradar_test_submit('apply', $repair);
    siteradar_test_expect('applied', $applied['phase'], 'apply recorded');
    siteradar_test_expect(true, $applied['verified'], 'apply read-back verified');
    siteradar_test_expect(array_replace($original, ['post_title' => $patch['replacement']]), $read(), 'only the title column changed');
    siteradar_test_expect($patch['replacement'], get_post($id)->post_title, 'core post cache reflects apply');
    siteradar_test_expect('applied', siteradar_test_submit('apply', $repair)['phase'], 'safe apply retry');
    siteradar_test_error('conflict', siteradar_test_submit('apply', ['repair_id' => $other['repair_id']]));
    siteradar_test_expect('applied', siteradar_test_submit('lookup', $repair)['phase'], 'lookup recovers an applied repair');
    $rolled_back = siteradar_test_submit('rollback', $repair);
    siteradar_test_expect('rolled_back', $rolled_back['phase'], 'rollback recorded');
    siteradar_test_expect(true, $rolled_back['verified'], 'rollback read-back verified');
    siteradar_test_expect($original, $read(), 'rollback restores the whole observed record');
    siteradar_test_expect('rolled_back', siteradar_test_submit('rollback', $repair)['phase'], 'safe rollback retry');
    siteradar_test_error('conflict', siteradar_test_submit('apply', $repair));

    $excerpt = siteradar_test_submit('preview', ['post_id' => (string) $id, 'field' => 'excerpt', 'replacement' => "Editorial\r\nexcerpt"]);
    $excerpt_repair = ['repair_id' => $excerpt['repair_id']];
    siteradar_test_expect("Editorial\nexcerpt", $excerpt['after'], 'form line endings are normalized before preview');
    siteradar_test_expect('applied', siteradar_test_submit('apply', $excerpt_repair)['phase'], 'excerpt apply verified');
    siteradar_test_expect(array_replace($original, ['post_excerpt' => "Editorial\nexcerpt"]), $read(), 'only the excerpt column changed');
    $wpdb->update($wpdb->posts, ['post_excerpt' => "Editorial\nExcerpt"], ['ID' => $id]);
    siteradar_test_error('conflict', siteradar_test_submit('rollback', $excerpt_repair));
    siteradar_test_expect("Editorial\nExcerpt", $read()['post_excerpt'], 'case-only intervening edit survives');
    siteradar_test_expect($body, $read()['post_content'], 'body survives all operations');

    $pending = siteradar_test_submit('preview', $patch);
    $wpdb->update($wpdb->posts, ['post_modified' => '2000-01-01 00:00:00'], ['ID' => $id]);
    siteradar_test_error('conflict', siteradar_test_submit('apply', ['repair_id' => $pending['repair_id']]));
    $expired = siteradar_test_submit('preview', $patch);
    $wpdb->update($wpdb->prefix . 'siteradar_repairs', ['expires_at' => time() - 1], ['repair_id' => $expired['repair_id']]);
    siteradar_test_error('expired', siteradar_test_submit('apply', ['repair_id' => $expired['repair_id']]));
    echo "WordPress repair cases passed.\n";
} finally {
    foreach ($posts as $id) {
        $wpdb->delete($wpdb->prefix . 'siteradar_repairs', ['post_id' => $id]);
        wp_delete_post($id, true);
    }
    foreach ($users as $user) {
        if (is_int($user)) {
            wp_delete_user($user);
        }
    }
    wp_set_current_user($original_user);
}
