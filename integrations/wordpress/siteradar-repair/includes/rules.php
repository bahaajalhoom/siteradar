<?php

namespace SiteRadar\WordPress;

if (!defined('ABSPATH')) {
    exit;
}

const TITLE_BYTES = 300;
const EXCERPT_BYTES = 4000;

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

function supports_record(string $type, string $status, string $field): bool
{
    return in_array($status, ['publish', 'future', 'draft', 'pending', 'private'], true)
        && (($type === 'post' && column_for($field) !== null) || ($type === 'page' && $field === 'title'));
}

function valid_text(string $field, $value, bool $restoring = false): bool
{
    if (column_for($field) === null || !is_string($value) || strlen($value) > ($field === 'title' ? TITLE_BYTES : EXCERPT_BYTES)) {
        return false;
    }
    if ($field === 'title' && !$restoring && preg_match('/\A\s*\z/u', $value)) {
        return false;
    }
    $pattern = '/[<>\[\]{}\x00-\x1f\x7f-\x9f\x{2028}-\x{202e}\x{2066}-\x{2069}]/u';
    // Reject markup delimiters both literally and as HTML character references.
    // A malformed UTF-8 sequence also fails because preg_match returns false.
    $plain = $field === 'excerpt' ? str_replace("\n", '', $value) : $value;
    return preg_match($pattern, $plain) === 0
        && preg_match($pattern, html_entity_decode($plain, ENT_QUOTES | ENT_HTML5, 'UTF-8')) === 0;
}
