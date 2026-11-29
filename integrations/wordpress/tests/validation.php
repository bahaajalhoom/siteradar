<?php

// Run with: php integrations/wordpress/tests/validation.php
if (PHP_SAPI !== 'cli') {
    exit;
}

define('ABSPATH', __DIR__ . '/');
require dirname(__DIR__) . '/siteradar-repair/includes/rules.php';

use function SiteRadar\WordPress\column_for;
use function SiteRadar\WordPress\seo_field;
use function SiteRadar\WordPress\parse_post_id;
use function SiteRadar\WordPress\parse_repair_id;
use function SiteRadar\WordPress\supports_record;
use function SiteRadar\WordPress\valid_text;

function expect_same($expected, $actual, string $case): void
{
    if ($expected !== $actual) {
        throw new RuntimeException($case . ': ' . var_export($actual, true));
    }
}

expect_same(42, parse_post_id('42'), 'exact canonical positive ID');
foreach (['0', '-1', '+1', '01', '42.0', '42x', ' 42', '99999999999999999999999', ['42']] as $id) {
    expect_same(null, parse_post_id($id), 'invalid post ID');
}
expect_same(str_repeat('a', 32), parse_repair_id(str_repeat('a', 32)), 'valid repair ID');
expect_same(null, parse_repair_id(str_repeat('A', 32)), 'uppercase repair ID');
expect_same(null, parse_repair_id(['repair_id']), 'array repair ID');
expect_same('post_title', column_for('title'), 'title maps to one column');
expect_same('post_excerpt', column_for('excerpt'), 'excerpt maps to one column');
foreach (['post_content', 'post_title', 'slug', 'template', ['title']] as $field) {
    expect_same(null, column_for($field), 'invalid patch field');
}
expect_same(true, supports_record('page', 'publish', 'title'), 'published page title');
expect_same(false, supports_record('page', 'draft', 'excerpt'), 'page excerpt');
expect_same(true, supports_record('post', 'private', 'excerpt'), 'private post excerpt');
foreach (['trash', 'auto-draft', 'inherit', 'custom-status'] as $status) {
    expect_same(false, supports_record('post', $status, 'title'), 'unsupported status');
}
expect_same(false, supports_record('attachment', 'publish', 'title'), 'unsupported type');
expect_same(true, valid_text('title', "A café's \\ path & ampersand 🌍"), 'literal UTF-8 title');
expect_same(true, valid_text('excerpt', "one\ntwo"), 'multiline excerpt');
expect_same(true, valid_text('excerpt', ''), 'clear excerpt');
expect_same(true, valid_text('title', '', true), 'rollback to a legacy empty title');
expect_same(false, valid_text('excerpt', "one\r\ntwo"), 'must be normalized before validation');
expect_same(false, valid_text('title', "one\ntwo"), 'multiline title');
expect_same(false, valid_text('title', ''), 'cannot clear title');
expect_same(false, valid_text('title', '   '), 'blank title');
expect_same(true, valid_text('title', str_repeat('é', 150)), '300 bytes allowed');
expect_same(false, valid_text('title', str_repeat('é', 151)), 'title byte limit');
expect_same(true, valid_text('excerpt', str_repeat('e', 4000)), '4000 bytes allowed');
expect_same(false, valid_text('excerpt', str_repeat('e', 4001)), 'excerpt byte limit');
foreach (['<b>bold</b>', '&lt;b&gt;', '&#91;gallery&#93;', '[gallery]', '{{name}}', '<?php', "NUL\0", "\xff", "abc\u{202e}"] as $value) {
    expect_same(false, valid_text('excerpt', $value), 'unsafe excerpt rejected');
    expect_same(false, valid_text('title', $value, true), 'unsafe original cannot be restored');
}

expect_same('_yoast_wpseo_title', (seo_field('yoast_t') ?? [])[1] ?? null, 'Yoast title exact key');
expect_same('_yoast_wpseo_metadesc', seo_field('yoast_d')[1], 'Yoast description exact key');
expect_same('rank_math_title', seo_field('rank_t')[1], 'Rank Math title exact key');
expect_same('rank_math_description', seo_field('rank_d')[1], 'Rank Math description exact key');
foreach (['canonical', 'yoast_c', 'rank_c', 'schema', '_yoast_wpseo_title', ['rank_t']] as $field) {
    expect_same(null, seo_field($field), 'unsupported metadata field');
}
expect_same(true, supports_record('page', 'publish', 'yoast_d'), 'page SEO description');
expect_same(false, supports_record('revision', 'inherit', 'rank_t'), 'revision SEO title');
expect_same(true, valid_text('rank_d', 'Save 20% today &amp; tomorrow 🌍'), 'literal SEO description');
expect_same(true, valid_text('yoast_d', '', true), 'restore an existing empty row');
foreach (['%%title%%', '%title%', '%custom-field(price)%', '&#37;title&#37;', 'b:0;', 'N;', 'a:0:{}', "a\nb"] as $value) {
    expect_same(false, valid_text('rank_d', $value), 'unsafe SEO replacement rejected');
    expect_same(false, valid_text('yoast_t', $value, true), 'unsafe SEO original rejected');
}
expect_same(false, valid_text('rank_d', ''), 'SEO replacements require explicit text');
expect_same(false, valid_text('yoast_d', str_repeat('é', 2001)), 'SEO description byte limit');
expect_same(false, valid_text('rank_t', str_repeat('é', 151)), 'SEO title byte limit');

echo "Validation cases passed.\n";
