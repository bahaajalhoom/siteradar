<?php

namespace SiteRadar\WordPress;

if (!defined('ABSPATH')) {
    exit;
}

const TITLE_BYTES = 300;
const EXCERPT_BYTES = 4000;
const SEO_FIELDS = [
    'yoast_t' => ['yoast', '_yoast_wpseo_title', 'Yoast SEO title', TITLE_BYTES],
    'yoast_d' => ['yoast', '_yoast_wpseo_metadesc', 'Yoast meta description', EXCERPT_BYTES],
    'rank_t' => ['rank', 'rank_math_title', 'Rank Math SEO title', TITLE_BYTES],
    'rank_d' => ['rank', 'rank_math_description', 'Rank Math meta description', EXCERPT_BYTES],
];

function parse_post_id($value): ?int
{
    if (!is_string($value) || !preg_match('/\A[1-9][0-9]*\z/', $value)) {
        return null;
    }
    $id = filter_var($value, FILTER_VALIDATE_INT);
    return $id === false ? null : $id;
}

function parse_repair_id($value): ?string
{
    return is_string($value) && preg_match('/\A[0-9a-f]{32}\z/', $value) ? $value : null;
}

function column_for($field): ?string
{
    if ($field === 'title') {
        return 'post_title';
    }
    return $field === 'excerpt' ? 'post_excerpt' : null;
}

function seo_field($field): ?array
{
    // Keep field IDs within the existing journal's seven-byte field_name.
    return is_string($field) ? (SEO_FIELDS[$field] ?? null) : null;
}

function supports_record(string $type, string $status, string $field): bool
{
    return in_array($status, ['publish', 'future', 'draft', 'pending', 'private'], true)
        && in_array($type, ['post', 'page'], true)
        && ($field === 'title' || ($type === 'post' && $field === 'excerpt') || seo_field($field) !== null);
}

function valid_text(string $field, $value, bool $restoring = false): bool
{
    $seo = seo_field($field);
    $limit = $seo[3] ?? ($field === 'title' ? TITLE_BYTES : EXCERPT_BYTES);
    if ((column_for($field) === null && $seo === null) || !is_string($value) || strlen($value) > $limit) {
        return false;
    }
    if ($field !== 'excerpt' && !$restoring && preg_match('/\A\s*\z/u', $value)) {
        return false;
    }
    $pattern = '/[<>\[\]{}\x00-\x1f\x7f-\x9f\x{2028}-\x{202e}\x{2066}-\x{2069}]/u';
    // Reject markup delimiters both literally and as HTML character references.
    // A malformed UTF-8 sequence also fails because preg_match returns false.
    $plain = $field === 'excerpt' ? str_replace("\n", '', $value) : $value;
    $decoded = html_entity_decode($plain, ENT_QUOTES | ENT_HTML5, 'UTF-8');
    if ($seo !== null) {
        // Both providers expand percent-delimited variables. WordPress also
        // interprets serialized-looking metadata as typed values when reading.
        $tokens = '/%%|%(?:[a-z0-9_-]+\([^)]*\)|[^\s%]+)%/iu';
        if (preg_match($tokens, $plain) || preg_match($tokens, $decoded)
            || preg_match('/\A\s*(?:N|[bidsaOCErR]:[+-]?\d.*|d:-?(?:INF|NAN));\s*\z/', $plain)) {
            return false;
        }
    }
    return preg_match($pattern, $plain) === 0
        && preg_match($pattern, $decoded) === 0;
}
