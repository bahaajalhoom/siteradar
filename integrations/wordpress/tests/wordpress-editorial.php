<?php

// Run on a disposable WordPress installation only. Playground may load the
// plugin directly without activation because its existing repair engine requires MySQL.
if (!defined('ABSPATH') && is_file('/wordpress/wp-load.php')) { require '/wordpress/wp-load.php'; }
if (PHP_SAPI !== 'cli' || !defined('ABSPATH')) { exit(1); }
$plugin = dirname(__DIR__) . '/siteradar-repair/siteradar-repair.php';
require_once $plugin;
require_once ABSPATH . 'wp-admin/includes/user.php';

use function SiteRadar\WordPress\editorial_submission;

function editorial_expect($expected,$actual,string $name):void
{
    if ($expected !== $actual) { throw new RuntimeException($name . ': ' . var_export($actual,true)); }
}
function editorial_result($value)
{
    return is_wp_error($value) ? $value->get_error_code() : ($value['phase'] ?? $value);
}
function editorial_submit(array $fields, string $method = 'POST')
{
    return editorial_submission(wp_slash($fields),$method);
}

global $wpdb;
$previous_user=get_current_user_id();
$previous_home=get_option('home');
$admin=wp_insert_user(['user_login'=>'sr-admin-' . wp_generate_uuid4(),'user_pass'=>wp_generate_password(),'role'=>'administrator']);
$reader=wp_insert_user(['user_login'=>'sr-read-' . wp_generate_uuid4(),'user_pass'=>wp_generate_password(),'role'=>'subscriber']);
$other_admin=wp_insert_user(['user_login'=>'sr-other-' . wp_generate_uuid4(),'user_pass'=>wp_generate_password(),'role'=>'administrator']);
$posts=[];
$options=[];
try {
    update_option('home','https://example.test');
    wp_set_current_user($admin);
    $original=wp_insert_post(['post_type'=>'page','post_title'=>'Original','post_content'=>'Original body',
        'post_status'=>'publish','post_author'=>$admin],true);
    if(is_wp_error($original)) {throw new RuntimeException($original->get_error_message());}
    $posts[]=$original;
    $package=[
      'schema'=>'siteradar-editorial-handoff-v1','kind'=>'manual_editorial_handoff',
      'manualChecks'=>['scope'=>true,'facts'=>true,'editorial'=>true],
      'brief'=>['action'=>'update','website'=>'https://example.test','target'=>get_permalink($original)],
      'draft'=>['title'=>'Revised guide','description'=>'A manual editorial note.',
        'body'=>"# Guide\n\nThis is a draft.\n\n[gallery] <script>not executable</script>"],
    ];
    $input=['operation'=>'preview','_wpnonce'=>wp_create_nonce('sr-editorial-preview'),'original_id'=>(string)$original,
        'handoff'=>wp_json_encode($package)];
    editorial_expect('method',editorial_result(editorial_submit($input,'GET')),'GET rejects');
    editorial_expect('nonce',editorial_result(editorial_submit(array_replace($input,['_wpnonce'=>'wrong']))),'nonce rejects');
    $wrong_site=$package;$wrong_site['brief']['target']='https://elsewhere.test/page';
    editorial_expect('scope',editorial_result(editorial_submit(array_replace($input,['handoff'=>wp_json_encode($wrong_site)]))),'cross-site target rejects');
    wp_set_current_user($reader);
    editorial_expect('forbidden',editorial_result(editorial_submit($input)),'subscriber rejects');
    wp_set_current_user($admin);

    $preview=editorial_submit($input);
    editorial_expect('preview',editorial_result($preview),'preview created');
    editorial_expect('Original body',get_post($original)->post_content,'preview leaves original unchanged');
    $approval=['operation'=>'draft','ticket'=>$preview['ticket'],'_wpnonce'=>wp_create_nonce('sr-editorial-draft:'.$preview['ticket'])];
    wp_set_current_user($other_admin);
    $foreign=array_replace($approval,['_wpnonce'=>wp_create_nonce('sr-editorial-draft:'.$preview['ticket'])]);
    editorial_expect('preview',editorial_result(editorial_submit($foreign)),'preview bound to owner');
    wp_set_current_user($admin);
    wp_update_post(['ID'=>$original,'post_title'=>'Original edited meanwhile']);
    editorial_expect('conflict',editorial_result(editorial_submit($approval)),'stale original needs review');

    $preview=editorial_submit($input);
    $approval=['operation'=>'draft','ticket'=>$preview['ticket'],'_wpnonce'=>wp_create_nonce('sr-editorial-draft:'.$preview['ticket'])];
    $saved=editorial_submit($approval);
    editorial_expect('saved',editorial_result($saved),'draft saved');
    $posts[]=$saved['post_id'];
    $options[]='sr_editorial_draft_'.$preview['data']['hash'];
    editorial_expect('draft',get_post_status($saved['post_id']),'not published');
    editorial_expect('publish',get_post_status($original),'original remains published');
    editorial_expect('Original body',get_post($original)->post_content,'no overwrite of original');
    editorial_expect('A manual editorial note.',get_post_meta($saved['post_id'],'_siteradar_meta_description',true),'meta note retained');
    editorial_expect(false,strpos(get_post($saved['post_id'])->post_content,'<script>')!==false,'raw markup not active');
    editorial_expect(false,strpos(get_post($saved['post_id'])->post_content,'[gallery]')!==false,'literal shortcode not active');
    editorial_expect('preview',editorial_result(editorial_submit($approval)),'consumed ticket expires');

    $dupe=editorial_submit($input);
    $replayed=editorial_submit(['operation'=>'draft','ticket'=>$dupe['ticket'],'_wpnonce'=>wp_create_nonce('sr-editorial-draft:'.$dupe['ticket'])]);
    editorial_expect($saved['post_id'],$replayed['post_id']??null,'duplicate package returns existing draft');
    editorial_expect(true,$replayed['existing']??false,'duplicate reported');

    $fresh=$package;$fresh['brief']['action']='create';$fresh['brief']['target']=null;$fresh['draft']['title']='A new draft';
    $create=editorial_submit(array_replace($input,['original_id'=>'','handoff'=>wp_json_encode($fresh)]));
    editorial_expect('preview',editorial_result($create),'a new page can be previewed');
    $new=editorial_submit(['operation'=>'draft','ticket'=>$create['ticket'],'_wpnonce'=>wp_create_nonce('sr-editorial-draft:'.$create['ticket'])]);
    editorial_expect('saved',editorial_result($new),'a new draft page is saved');
    $posts[]=$new['post_id'];
    $options[]='sr_editorial_draft_'.$create['data']['hash'];
    editorial_expect('page',get_post_type($new['post_id']),'new draft uses page type');
    echo "WordPress editorial integration passed: capability, nonce, scope, stale preview, draft-only, read-back and duplicate protection.\n";
} finally {
    wp_set_current_user($admin);
    foreach ($posts as $post) { wp_delete_post($post,true); }
    foreach ($options as $option) {
        $wpdb->delete($wpdb->options,['option_name'=>$option],['%s']);
        delete_option($option.'_post');
    }
    update_option('home',$previous_home);
    foreach ([$admin,$reader,$other_admin] as $user) { if(!is_wp_error($user)) {wp_delete_user($user);} }
    wp_set_current_user($previous_user);
}
