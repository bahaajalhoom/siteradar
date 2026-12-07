<?php

namespace SiteRadar\WordPress;

function editorial_schedule_snapshot(int $id)
{
    if (!can_manage_repairs() || !current_user_can('edit_post',$id)) { return forbidden(); }
    $post = get_post($id);
    if (!$post || $post->post_type!=='page' || $post->post_status!=='draft' || $post->post_password!=='' ||
        !metadata_exists('post',$id,'_siteradar_editorial_original') ||
        (string) get_post_meta($id,'_siteradar_editorial_original',true)!=='0' ||
        !metadata_exists('post',$id,'_siteradar_meta_description')) {
        return editorial_error('schedule_scope','Only a new, unprotected SiteRadar page draft can be scheduled here. Existing page copies are excluded.');
    }
    $type = get_post_type_object('page');
    if (!$type || !current_user_can($type->cap->publish_posts)) { return forbidden(); }
    if (!function_exists('wp_check_post_lock')) { require_once ABSPATH . 'wp-admin/includes/post.php'; }
    if (wp_check_post_lock($id)) { return editorial_error('schedule_conflict','Another editor is editing this draft. Try again after they close it.'); }
    $fields = [$post->post_title,$post->post_content,$post->post_excerpt,$post->post_name,$post->post_parent,
        $post->post_status,$post->post_author,$post->post_modified_gmt,$post->post_date_gmt,
        get_post_meta($id,'_siteradar_meta_description',true)];
    return ['post'=>$post,'hash'=>hash('sha256',serialize($fields))];
}

function editorial_schedule_utc(string $value, int $now): ?int
{
    if (!preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\z/',$value)) { return null; }
    $date = \DateTimeImmutable::createFromFormat('!Y-m-d\TH:i',$value,new \DateTimeZone('UTC'));
    if (!$date || $date->format('Y-m-d\TH:i')!==$value) { return null; }
    $at = $date->getTimestamp();
    return $at >= $now+300 && $at <= $now+90*DAY_IN_SECONDS ? $at : null;
}

function editorial_schedule_request(array $input, string $op)
{
    $nonce = $input['_wpnonce'] ?? '';
    if ($op==='schedule_preview') {
        if (!is_string($nonce) || !wp_verify_nonce($nonce,'sr-editorial-schedule-preview')) {
            return editorial_error('nonce','The scheduling security check failed.');
        }
        $id = parse_post_id($input['draft_id'] ?? null);
        $date = $input['schedule_utc'] ?? null;
        $at = is_string($date) ? editorial_schedule_utc($date,time()) : null;
        if (!$id || !$at) { return editorial_error('schedule_time','Enter a draft ID and a UTC date between 5 minutes and 90 days from now.'); }
        $snapshot = editorial_schedule_snapshot($id);
        if (is_wp_error($snapshot)) { return $snapshot; }
        $ticket = str_replace('-','',wp_generate_uuid4());
        $confirmation = ['id'=>$id,'at'=>$at,'hash'=>$snapshot['hash'],'owner'=>get_current_user_id()];
        if (!set_transient('sr_editorial_schedule_'.$ticket,$confirmation,10*MINUTE_IN_SECONDS)) {
            return editorial_error('schedule_preview','WordPress could not save the scheduling preview.');
        }
        return array_merge(['phase'=>'schedule_preview','ticket'=>$ticket,'title'=>$snapshot['post']->post_title,
            'body'=>$snapshot['post']->post_content],$confirmation);
    }
    $ticket = $input['ticket'] ?? '';
    if (!is_string($ticket) || !preg_match('/\A[a-f0-9]{32}\z/',$ticket) ||
        !is_string($nonce) || !wp_verify_nonce($nonce,'sr-editorial-schedule-commit:'.$ticket)) {
        return editorial_error('nonce','The scheduling approval security check failed.');
    }
    if (($input['approve_schedule'] ?? '')!=='1') {
        return editorial_error('schedule_approval','Confirm automatic publication at the stated UTC time.');
    }
    $key='sr_editorial_schedule_'.$ticket;
    $preview=get_transient($key);
    if (!is_array($preview) || $preview['owner']!==get_current_user_id() || $preview['at']<time()+300) {
        return editorial_error('schedule_preview','The scheduling preview expired or belongs to another administrator. Preview again.');
    }
    global $wpdb;
    $lock='sr_editorial_schedule_lock_'.$preview['id'];
    if ($wpdb->query($wpdb->prepare('INSERT IGNORE INTO %i (option_name, option_value, autoload) VALUES (%s,%s,%s)',
        $wpdb->options,$lock,'scheduling','no'))!==1) {
        return editorial_error('schedule_conflict','Another scheduling request is active or ended unexpectedly. Check this page in WordPress before retrying.');
    }
    try {
        $snapshot=editorial_schedule_snapshot($preview['id']);
        if (is_wp_error($snapshot)) { return $snapshot; }
        if (!hash_equals($preview['hash'],$snapshot['hash'])) {
            return editorial_error('schedule_conflict','This draft changed after preview. Review it again before scheduling.');
        }
        $utc=gmdate('Y-m-d H:i:s',$preview['at']);
        $result=wp_update_post([
            'ID'=>$preview['id'],'post_status'=>'future','edit_date'=>true,
            'post_date'=>get_date_from_gmt($utc),'post_date_gmt'=>$utc,
        ],true);
        delete_transient($key);
        if (is_wp_error($result) || !$result || get_post_status($preview['id'])!=='future' ||
            (int) wp_next_scheduled('publish_future_post',[$preview['id']])!==$preview['at']) {
            return editorial_error('schedule_verify','Could not verify a matching WordPress schedule. Inspect this page in WordPress before retrying.');
        }
        return ['phase'=>'scheduled','post_id'=>$preview['id'],'at'=>$preview['at']];
    } finally {
        $wpdb->delete($wpdb->options,['option_name'=>$lock],['%s']);
    }
}
