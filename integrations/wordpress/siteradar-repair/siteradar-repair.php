<?php
/**
 * Plugin Name: SiteRadar Repair
 * Description: Preview, apply, and roll back narrow plain-text post repairs in WordPress admin.
 * Version: 1.4.0
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Author: SiteRadar
 * License: GPL-2.0-or-later
 */

namespace SiteRadar\WordPress;

if (!defined('ABSPATH')) {
    exit;
}

require_once __DIR__ . '/includes/rules.php';
require_once __DIR__ . '/includes/repairs.php';
require_once __DIR__ . '/includes/admin.php';
require_once __DIR__ . '/includes/editorial.php';
require_once __DIR__ . '/includes/schedule.php';

register_activation_hook(__FILE__, __NAMESPACE__ . '\\activate');
add_action('admin_menu', __NAMESPACE__ . '\\register_screen');

add_action('admin_menu', __NAMESPACE__ . '\\register_editorial_screen');
add_action('add_meta_boxes', __NAMESPACE__ . '\\register_editorial_notes', 10, 2);
