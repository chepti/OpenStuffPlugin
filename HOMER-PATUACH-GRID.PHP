<?php
/**
 * Plugin Name:       Homer Patuach Grid
 * Plugin URI:        https://homerpatuach.com/
 * Description:       Enhances Homer Patuach with a dynamic, filterable grid layout for posts.
 * Version:           1.9.8
 * Author:            Homer Patuach Team
 * Author URI:        https://chepti.com/
 * License:           GPL-2.0+
 * License URI:       http://www.gnu.org/licenses/gpl-2.0.txt
 * Text Domain:       hpg
 */

if ( ! defined( 'ABSPATH' ) ) exit;

define( 'HPG_VERSION', '1.9.8' );
define( 'HPG_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'HPG_PLUGIN_URL', plugin_dir_url( __FILE__ ) );

// --- All code from form-handler.php is now here ---

/**
 * Renders the "Add Post" button via a shortcode.
 */
function hpg_add_post_button_shortcode() {
    ob_start();
    ?>
    <a href="#" id="hpg-open-popup-button" class="hpg-button">הוספת פוסט חדש</a>
    <?php
    return ob_get_clean();
}
add_shortcode('hpg_add_post_button', 'hpg_add_post_button_shortcode');


/**
 * Renders the submission form itself.
 * Can be called directly or via the popup.
 */
function hpg_render_submission_form() {
    if (!is_user_logged_in()) {
        return '<p>יש להתחבר כדי להעלות תוכן.</p>';
    }

    ob_start();
    ?>
    <div id="hpg-direct-form-wrapper">
        <form id="hpg-submission-form" method="post" enctype="multipart/form-data">
            
            <?php
            if (isset($_GET['submission_errors'])) {
                $error_json = urldecode($_GET['submission_errors']);
                $errors = json_decode($error_json);
                if (!empty($errors) && is_array($errors)) {
                    echo '<div class="hpg-form-errors">';
                    echo '<strong>אופס! נראה שיש כמה שגיאות:</strong>';
                    echo '<ul>';
                    foreach ($errors as $error) {
                        echo '<li>' . esc_html($error) . '</li>';
                    }
                    echo '</ul>';
                    echo '</div>';
                }
            }
            ?>

            <h2>העלאת תוכן חדש</h2>

            <p>
                <label for="hpg_post_title">כותרת*</label>
                <input type="text" id="hpg_post_title" name="hpg_post_title" placeholder="כותרת קצרה וקליטה">
            </p>

            <p>
                <label for="hpg_post_intro">פתיח / תקציר*</label>
                <textarea id="hpg_post_intro" name="hpg_post_intro" rows="4" placeholder="תיאור התוכן של הפריט, הסבר איך משתמשים בו ומה מטרתו"></textarea>
            </p>

            <div class="hpg-form-row">
                <p class="hpg-form-col">
                    <label for="hpg_content_link">קישור לתוכן*</label>
                    <input type="url" id="hpg_content_link" name="hpg_content_link" placeholder="https://example.com/my-lesson">
                </p>
                <p class="hpg-form-col">
                    <label for="hpg_credit">קרדיט</label>
                    <input type="text" id="hpg_credit" name="hpg_credit" placeholder="למי לתת את הקרדיט?">
                </p>
            </div>
             <div class="hpg-form-row">
                <p class="hpg-form-col">
                    <label for="hpg_platform">פלטפורמה</label>
                    <input type="text" id="hpg_platform" name="hpg_platform" placeholder="באיזה כלי או פלטפורמה נוצר הפריט?">
                </p>
                <p class="hpg-form-col">
                    <label for="hpg_post_tags">תגיות (מופרדות בפסיק)</label>
                    <input type="text" id="hpg_post_tags" name="hpg_post_tags" placeholder="לדוגמה: עבודה בקבוצות, AI, למידה עצמאית, אוסף">
                </p>
            </div>

            <?php
            if (!function_exists('hpg_render_taxonomy_chips')) {
                function hpg_render_taxonomy_chips($taxonomy_slug, $label, $is_multiselect = true) {
                    $terms = get_terms(['taxonomy' => $taxonomy_slug, 'hide_empty' => false]);
                    if (empty($terms) || is_wp_error($terms)) return;

                    // Create a hierarchical structure
                    $terms_hierarchical = [];
                    foreach ($terms as $term) {
                        if ($term->parent == 0) {
                            $terms_hierarchical[$term->term_id] = [
                                'term' => $term,
                                'children' => []
                            ];
                        }
                    }
                    foreach ($terms as $term) {
                        if ($term->parent != 0 && isset($terms_hierarchical[$term->parent])) {
                            $terms_hierarchical[$term->parent]['children'][] = $term;
                        }
                    }

                    echo '<div class="hpg-chip-group" data-taxonomy="' . esc_attr($taxonomy_slug) . '">';
                    echo '<label>' . esc_html($label) . '*</label>';
                    echo '<div class="hpg-chips-container">';
                    
                    $input_type = $is_multiselect ? 'checkbox' : 'radio';
                    $name = $is_multiselect ? "hpg_{$taxonomy_slug}_tax[]" : "hpg_{$taxonomy_slug}_tax";

                    foreach ($terms_hierarchical as $parent_id => $data) {
                        $parent_term = $data['term'];
                        $children = $data['children'];
                        $has_children = !empty($children);

                        echo '<div class="hpg-chip-wrapper">'; // Wrapper for parent and its children
                        // Parent chip
                        $parent_chip_class = 'hpg-chip hpg-parent-chip' . ($has_children ? ' hpg-has-children' : '');
                        echo '<div class="' . $parent_chip_class . '">';
                        echo '<input type="' . $input_type . '" id="term-' . esc_attr($parent_term->term_id) . '" name="' . $name . '" value="' . esc_attr($parent_term->term_id) . '" data-term-id="' . esc_attr($parent_term->term_id) . '">';
                        
                        $label_content = esc_html($parent_term->name);
                        if ($has_children) {
                            $label_content .= ' <span class="hpg-toggle-icon"></span>';
                        }
                        echo '<label for="term-' . esc_attr($parent_term->term_id) . '">' . $label_content . '</label>';
                        echo '</div>';

                        // Children chips (hidden by default)
                        if ($has_children) {
                            echo '<div class="hpg-child-chips-container" data-parent-id="' . esc_attr($parent_term->term_id) . '">';
                            foreach ($children as $child_term) {
                                echo '<div class="hpg-chip hpg-child-chip">';
                                echo '<input type="' . $input_type . '" id="term-' . esc_attr($child_term->term_id) . '" name="' . $name . '" value="' . esc_attr($child_term->term_id) . '">';
                                echo '<label for="term-' . esc_attr($child_term->term_id) . '">' . esc_html($child_term->name) . '</label>';
                                echo '</div>';
                            }
                            echo '</div>';
                        }
                        echo '</div>'; // End wrapper
                    }

                    // Also display terms that have no parent and no children
                     foreach ($terms as $term) {
                        if ($term->parent == 0) {
                            $is_parent = false;
                            foreach($terms_hierarchical as $parent_data) {
                                if($parent_data['term']->term_id == $term->term_id) {
                                    $is_parent = true;
                                    break;
                                }
                            }
                            if(!$is_parent) {
                                echo '<div class="hpg-chip">';
                                echo '<input type="' . $input_type . '" id="term-' . esc_attr($term->term_id) . '" name="' . $name . '" value="' . esc_attr($term->term_id) . '">';
                                echo '<label for="term-' . esc_attr($term->term_id) . '">' . esc_html($term->name) . '</label>';
                                echo '</div>';
                            }
                        }
                    }

                    echo '</div></div>';
                }
            }

            hpg_render_taxonomy_chips('class', 'כיתה');
            hpg_render_taxonomy_chips('subject', 'תחום דעת');
            hpg_render_taxonomy_chips('category', 'קטגוריה'); 
            ?>

            <p>
                <label for="hpg_featured_image">תמונה ראשית*</label>
                <input type="file" id="hpg_featured_image" name="hpg_featured_image" accept="image/*">
                <small class="hpg-image-url-toggle">או הדביקו קישור לתמונה בשדה הבא:</small>
                <input type="url" id="hpg_image_url" name="hpg_image_url" placeholder="https://example.com/image.jpg" style="display: none;">
            </p>

            <?php wp_nonce_field('hpg_new_post_action', 'hpg_new_post_nonce'); ?>
            <input type="hidden" name="action" value="hpg_submit_post">

            <p>
                <button type="submit" id="hpg-form-submit-button" class="hpg-button">שליחת התוכן לבדיקה</button>
            </p>
        </form>
    </div>
    <?php
    return ob_get_clean();
}

/**
 * Handles the frontend post submission logic.
 */
function hpg_handle_post_submission() {
    if (isset($_POST['action']) && $_POST['action'] === 'hpg_submit_post' && isset($_POST['hpg_new_post_nonce'])) {

        if (!wp_verify_nonce($_POST['hpg_new_post_nonce'], 'hpg_new_post_action')) {
            wp_die('Security check failed.');
        }

        if (!function_exists('update_field')) {
            wp_die('ACF Pro is required for this feature to work.');
        }

        $errors = [];

        $title = sanitize_text_field($_POST['hpg_post_title']);
        $intro = sanitize_textarea_field($_POST['hpg_post_intro']);
        $content_link = esc_url_raw($_POST['hpg_content_link']);
        $credit = sanitize_text_field($_POST['hpg_credit']);
        $platform = sanitize_text_field($_POST['hpg_platform']);
        $tags = sanitize_text_field($_POST['hpg_post_tags']);
        
        $class_ids = isset($_POST['hpg_class_tax']) ? array_map('intval', $_POST['hpg_class_tax']) : [];
        $subject_ids = isset($_POST['hpg_subject_tax']) ? array_map('intval', $_POST['hpg_subject_tax']) : [];
        $category_ids = isset($_POST['hpg_category_tax']) ? array_map('intval', $_POST['hpg_category_tax']) : [];
        
        $image_url = esc_url_raw($_POST['hpg_image_url']);

        if (empty($title)) $errors['hpg_post_title'] = 'כותרת היא שדה חובה.';
        if (empty($intro)) $errors['hpg_post_intro'] = 'פתיח הוא שדה חובה.';
        if (empty($content_link) || !filter_var($content_link, FILTER_VALIDATE_URL)) $errors['hpg_content_link'] = 'קישור לתוכן אינו תקין.';
        if (empty($class_ids)) $errors['hpg_class_tax'] = 'יש לבחור לפחות כיתה אחת.';
        if (empty($subject_ids)) $errors['hpg_subject_tax'] = 'יש לבחור לפחות תחום דעת אחד.';
        if (empty($category_ids)) $errors['hpg_category_tax'] = 'יש לבחור לפחות קטגוריה אחת.';
        if (empty($_FILES['hpg_featured_image']['name']) && empty($image_url)) $errors['hpg_featured_image'] = 'יש להעלות תמונה ראשית או להדביק קישור.';
        
        if (!empty($errors)) {
            $referer = wp_get_referer();
            if (!$referer) {
                $referer = home_url('/');
            }
            $redirect_url = add_query_arg('submission_errors', urlencode(json_encode($errors)), $referer);
            wp_redirect($redirect_url . '#hpg-popup-overlay');
            exit;
        }

        $post_data = array(
            'post_title'    => $title,
            'post_content'  => '', 
            'post_status'   => 'pending',
            'post_author'   => get_current_user_id(),
            'post_type'     => 'post',
        );

        $post_id = wp_insert_post($post_data, true);

        if (is_wp_error($post_id)) {
            wp_die('An error occurred while creating the post: ' . $post_id->get_error_message());
        }

        wp_set_object_terms($post_id, $class_ids, 'class');
        wp_set_object_terms($post_id, $subject_ids, 'subject');
        wp_set_object_terms($post_id, $category_ids, 'category');

        if (!empty($tags)) {
            wp_set_post_tags($post_id, $tags, false);
        }

        update_field('post_intro', $intro, $post_id);
        update_field('post_link', $content_link, $post_id);
        update_field('post_credit', $credit, $post_id);
        update_field('post_platform', $platform, $post_id);

        if (!function_exists('media_handle_upload')) {
            require_once(ABSPATH . 'wp-admin/includes/file.php');
            require_once(ABSPATH . 'wp-admin/includes/image.php');
            require_once(ABSPATH . 'wp-admin/includes/media.php');
        }

        $attachment_id = 0;
        if (isset($_FILES['hpg_featured_image']) && $_FILES['hpg_featured_image']['size'] > 0) {
            $attachment_id = media_handle_upload('hpg_featured_image', $post_id);
        }

        if ($attachment_id && !is_wp_error($attachment_id)) {
            set_post_thumbnail($post_id, $attachment_id);
        }

        wp_redirect(home_url('?post_submitted=true'));
        exit;
    }
}
add_action('template_redirect', 'hpg_handle_post_submission');

/**
 * Adds the submission popup modal to the site footer.
 * This is hooked to wp_footer.
 */
function hpg_add_popup_to_footer() {
    if (!is_user_logged_in()) {
        return;
    }
    ?>
    <div id="hpg-popup-overlay" class="hpg-popup-hidden">
        <div class="hpg-popup-container">
             <div id="hpg-popup-content">
                <button id="hpg-close-popup-button" class="hpg-popup-close-btn" aria-label="סגירה">&times;</button>
                <?php echo hpg_render_submission_form(); ?>
            </div>
        </div>
    </div>
    <?php
}
add_action('wp_footer', 'hpg_add_popup_to_footer');

// --- End of form-handler code ---

// 1. Register Custom Taxonomies
function hpg_register_taxonomies() {
    // 'Subject' Taxonomy
    $subject_labels = [
        'name'              => _x( 'Subjects', 'taxonomy general name', 'hpg' ),
        'singular_name'     => _x( 'Subject', 'taxonomy singular name', 'hpg' ),
        'search_items'      => __( 'Search Subjects', 'hpg' ),
        'all_items'         => __( 'All Subjects', 'hpg' ),
        'parent_item'       => __( 'Parent Subject', 'hpg' ),
        'parent_item_colon' => __( 'Parent Subject:', 'hpg' ),
        'edit_item'         => __( 'Edit Subject', 'hpg' ),
        'update_item'       => __( 'Update Subject', 'hpg' ),
        'add_new_item'      => __( 'Add New Subject', 'hpg' ),
        'new_item_name'     => __( 'New Subject Name', 'hpg' ),
        'menu_name'         => __( 'תחום דעת', 'hpg' ),
    ];
    $subject_args = [
        'hierarchical'      => true,
        'labels'            => $subject_labels,
        'show_ui'           => true,
        'show_admin_column' => true,
        'query_var'         => true,
        'rewrite'           => [ 'slug' => 'subject' ],
        'show_in_rest'      => true, // Make taxonomy available in REST API
        'rest_base'         => 'subjects', // Custom endpoint name to match JS
    ];
    register_taxonomy( 'subject', [ 'post' ], $subject_args );

    // 'Class' Taxonomy
    $class_labels = [
        'name'              => _x( 'Classes', 'taxonomy general name', 'hpg' ),
        'singular_name'     => _x( 'Class', 'taxonomy singular name', 'hpg' ),
        'search_items'      => __( 'Search Classes', 'hpg' ),
        'all_items'         => __( 'All Classes', 'hpg' ),
        'parent_item'       => __( 'Parent Class', 'hpg' ),
        'parent_item_colon' => __( 'Parent Class:', 'hpg' ),
        'edit_item'         => __( 'Edit Class', 'hpg' ),
        'update_item'       => __( 'Update Class', 'hpg' ),
        'add_new_item'      => __( 'Add New Class', 'hpg' ),
        'new_item_name'     => __( 'New Class Name', 'hpg' ),
        'menu_name'         => __( 'כיתה', 'hpg' ),
    ];
    $class_args = [
        'hierarchical'      => true,
        'labels'            => $class_labels,
        'show_ui'           => true,
        'show_admin_column' => true,
        'query_var'         => true,
        'show_in_rest'      => true, // Expose this taxonomy to the REST API
        'rewrite'           => [ 'slug' => 'class' ],
        'rest_base'         => 'classes', // Custom endpoint name to match JS
    ];
    register_taxonomy( 'class', [ 'post' ], $class_args );
}
add_action( 'init', 'hpg_register_taxonomies' );

// 2. Enqueue Scripts and Styles
function hpg_load_scripts() {
    // FINAL-FINAL FIX: Corrected paths to include the 'assets' directory.
    wp_enqueue_style( 'hpg-style', plugin_dir_url( __FILE__ ) . 'assets/css/style.css', array(), HPG_VERSION );
    wp_enqueue_style('hpg-submission-style', plugin_dir_url(__FILE__) . 'assets/css/submission.css', array(), HPG_VERSION);
    wp_enqueue_script( 'hpg-ajax', plugin_dir_url( __FILE__ ) . 'assets/js/frontend-ajax.js', array('jquery'), HPG_VERSION, true );

    wp_localize_script( 'hpg-ajax', 'hpg_globals', array(
        'ajax_url' => admin_url( 'admin-ajax.php' ),
        'nonce'    => wp_create_nonce( 'hpg-nonce' )
    ) );
    
    // Enqueue submission script for all users so the login alert works.
    wp_enqueue_script('hpg-submission-script', plugin_dir_url(__FILE__) . 'assets/js/submission.js', array('jquery'), HPG_VERSION, true);

    // Enqueue submission assets (CSS, media uploader) only for logged-in users, as they are the only ones who see the popup.
    if (is_user_logged_in()) {
        // Needed for media uploader
        wp_enqueue_media();
    }
}
add_action('wp_enqueue_scripts', 'hpg_load_scripts');

/**
 * Enqueues scripts and styles for the admin bell feature.
 * Loads on both front-end and back-end for administrators.
 */
function hpg_enqueue_bell_assets() {
    // Only load for users who can edit other's posts and see the admin bar/are logged in
    if ( !is_user_logged_in() || !current_user_can('edit_others_posts') ) {
        return;
    }

    // Enqueue CSS for the admin bell, with dashicons as a dependency
    wp_enqueue_style('hpg-admin-bell-style', HPG_PLUGIN_URL . 'assets/css/admin-bell.css', ['dashicons'], HPG_VERSION);

    // Enqueue JS for the admin bell
    wp_enqueue_script('hpg-admin-bell-script', HPG_PLUGIN_URL . 'assets/js/admin-bell.js', ['jquery'], HPG_VERSION, true);

    // Localize script with data for AJAX
    wp_localize_script('hpg-admin-bell-script', 'hpg_admin_bell_globals', array(
        'ajax_url' => admin_url('admin-ajax.php'),
        'nonce'    => wp_create_nonce('hpg-admin-bell-nonce')
    ));
}
// Load on both frontend and admin area
add_action('wp_enqueue_scripts', 'hpg_enqueue_bell_assets');
add_action('admin_enqueue_scripts', 'hpg_enqueue_bell_assets');


// 3. Post Metadata Functions (Likes & Views)
function hpg_get_post_likes( $post_id ) {
    $count = get_post_meta( $post_id, '_hpg_like_count', true );
    return $count ? (int) $count : 0;
}

function hpg_get_post_views( $post_id ) {
    $count = get_post_meta( $post_id, '_hpg_view_count', true );
    return $count ? (int) $count : 0;
}

function hpg_track_post_views( $post_id = null ) {
    if ( ! is_single() ) return;
    if ( empty ( $post_id ) ) {
        global $post;
        $post_id = $post->ID;
    }
    if ( current_user_can('manage_options') ) return; // Don't count for admins

    $count = hpg_get_post_views( $post_id );
    update_post_meta( $post_id, '_hpg_view_count', $count + 1 );
}
add_action( 'wp_head', 'hpg_track_post_views' );


// Function to get the average rating for a post
function hpg_get_post_average_rating( $post_id ) {
    global $wpdb;
    $query = $wpdb->prepare( "
        SELECT AVG(meta.meta_value) 
        FROM {$wpdb->commentmeta} meta
        INNER JOIN {$wpdb->comments} comments ON meta.comment_id = comments.comment_ID
        WHERE comments.comment_post_ID = %d AND meta.meta_key = 'hpg_rating' AND comments.comment_approved = '1'
    ", $post_id );
    $average_rating = $wpdb->get_var( $query );
    return $average_rating ? round($average_rating, 1) : 0;
}

// Function to get the number of ratings for a post
function hpg_get_post_rating_count( $post_id ) {
    global $wpdb;
    $query = $wpdb->prepare( "
        SELECT COUNT(meta.meta_value) 
        FROM {$wpdb->commentmeta} meta
        INNER JOIN {$wpdb->comments} comments ON meta.comment_id = comments.comment_ID
        WHERE comments.comment_post_ID = %d AND meta.meta_key = 'hpg_rating' AND comments.comment_approved = '1'
    ", $post_id );
    $rating_count = $wpdb->get_var( $query );
    return $rating_count ? (int) $rating_count : 0;
}


// 4. AJAX Handlers
function hpg_like_post_ajax_handler() {
    check_ajax_referer( 'hpg-nonce', 'nonce' );

    if ( isset( $_POST['post_id'] ) ) {
        $post_id = intval( $_POST['post_id'] );
        $count = hpg_get_post_likes( $post_id );
        $new_count = $count + 1;
        update_post_meta( $post_id, '_hpg_like_count', $new_count );
        wp_send_json_success( [ 'new_count' => $new_count ] );
    } else {
        wp_send_json_error( 'Invalid post ID' );
    }
}
add_action( 'wp_ajax_hpg_like_post', 'hpg_like_post_ajax_handler' );
add_action( 'wp_ajax_nopriv_hpg_like_post', 'hpg_like_post_ajax_handler' );

/**
 * AJAX handler for getting pending posts (for admins).
 */
function hpg_get_pending_posts_ajax() {
    check_ajax_referer('hpg-admin-bell-nonce', 'nonce');

    if (!current_user_can('edit_others_posts')) {
        wp_send_json_error('Unauthorized');
    }

    $pending_posts_query = new WP_Query([
        'post_status' => 'pending',
        'posts_per_page' => -1,
    ]);

    $posts_data = [];
    if ($pending_posts_query->have_posts()) {
        while ($pending_posts_query->have_posts()) {
            $pending_posts_query->the_post();
            $post_id = get_the_ID();
            $posts_data[] = [
                'id' => $post_id,
                'title' => get_the_title(),
                'intro' => wpautop(make_clickable(get_field('post_intro', $post_id))),
                'author_name' => get_the_author(),
                'preview_link' => get_preview_post_link($post_id),
                'thumbnail' => get_the_post_thumbnail_url($post_id, 'thumbnail'),
                'html' => hpg_get_pending_post_card_html($post_id) // Generate card HTML on the server
            ];
        }
    }
    wp_reset_postdata();

    wp_send_json_success($posts_data);
}
add_action('wp_ajax_hpg_get_pending_posts', 'hpg_get_pending_posts_ajax');

/**
 * AJAX handler for approving a pending post.
 */
function hpg_approve_post_ajax() {
    check_ajax_referer('hpg-admin-bell-nonce', 'nonce');

    if (!current_user_can('edit_others_posts')) {
        wp_send_json_error('Unauthorized');
    }

    if (isset($_POST['post_id'])) {
        $post_id = intval($_POST['post_id']);
        $result = wp_update_post([
            'ID' => $post_id,
            'post_status' => 'publish',
        ]);

        if (is_wp_error($result)) {
            wp_send_json_error($result->get_error_message());
        } else {
            wp_send_json_success(['message' => 'Post approved successfully.']);
        }
    } else {
        wp_send_json_error('Invalid post ID.');
    }
}
add_action('wp_ajax_hpg_approve_post', 'hpg_approve_post_ajax');

/**
 * AJAX handler for filtering posts.
 */
function hpg_filter_posts_handler() {
    // Nonce verification
    if ( !isset($_POST['nonce']) || !wp_verify_nonce($_POST['nonce'], 'hpg-nonce') ) {
        wp_send_json_error(array('html' => '<p>Nonce verification failed.</p>'));
        return;
    }

    $args = [
        'post_type'      => 'post',
        'posts_per_page' => -1, // You might want to add pagination later
        'post_status'    => 'publish',
    ];

    $tax_query = [];
    if ( ! empty( $_POST['subject_filter'] ) ) {
        $tax_query[] = [
            'taxonomy' => 'subject',
            'field'    => 'term_id',
            'terms'    => intval( $_POST['subject_filter'] ),
        ];
    }
    if ( ! empty( $_POST['class_filter'] ) ) {
        $tax_query[] = [
            'taxonomy' => 'class',
            'field'    => 'term_id',
            'terms'    => intval( $_POST['class_filter'] ),
        ];
    }
    if ( count( $tax_query ) > 0 ) {
        $tax_query['relation'] = 'AND';
        $args['tax_query'] = $tax_query;
    }

    if ( ! empty( $_POST['search_filter'] ) ) {
        $search_term = sanitize_text_field( $_POST['search_filter'] );
        $args['s'] = $search_term;

        // Extend search to author display_name and ACF/meta values
        $join_filter = function( $join ) {
            global $wpdb;
            $join .= " LEFT JOIN {$wpdb->users} ON {$wpdb->posts}.post_author = {$wpdb->users}.ID ";
            $join .= " LEFT JOIN {$wpdb->postmeta} ON {$wpdb->posts}.ID = {$wpdb->postmeta}.post_id ";
            return $join;
        };

        // Safer: modify the search SQL block instead of tacking on loose ORs
        $search_filter = function( $search, $wp_query ) use ( $search_term ) {
            global $wpdb;
            $like = '%' . $wpdb->esc_like( $search_term ) . '%';
            $extra_or = $wpdb->prepare(
                "({$wpdb->users}.display_name LIKE %s) OR ({$wpdb->postmeta}.meta_value LIKE %s)",
                $like,
                $like
            );
            $search = (string) $search;
            if ( trim( $search ) !== '' ) {
                // Strip the leading AND and wrap original in parentheses, OR with our extra conditions
                $trimmed = preg_replace( '/^\s*AND\s*/i', '', $search );
                return " AND ((" . $trimmed . ") OR " . $extra_or . ")";
            }
            // No default search block? just add ours
            return " AND (" . $extra_or . ")";
        };

        // Avoid duplicates when joining postmeta
        $distinct_filter = function( $distinct ) { return 'DISTINCT'; };
        $groupby_filter = function( $groupby ) { global $wpdb; $idcol = "{$wpdb->posts}.ID"; return empty($groupby) ? $idcol : (strpos($groupby, $idcol) === false ? $groupby . ", " . $idcol : $groupby); };

        add_filter( 'posts_join', $join_filter );
        add_filter( 'posts_search', $search_filter, 20, 2 );
        add_filter( 'posts_distinct', $distinct_filter );
        add_filter( 'posts_groupby', $groupby_filter );
    }

    // Randomize order when requested
    if ( isset($_POST['randomize']) && intval($_POST['randomize']) === 1 ) {
        $args['orderby'] = 'rand';
    }

    $query = new WP_Query( $args );

    // Remove temp filters to avoid polluting other queries
    if ( ! empty( $_POST['search_filter'] ) ) {
        remove_filter( 'posts_join', $join_filter );
        remove_filter( 'posts_search', $search_filter, 20 );
        remove_filter( 'posts_distinct', $distinct_filter );
        remove_filter( 'posts_groupby', $groupby_filter );
    }

    ob_start();
    if ( $query->have_posts() ) {
        while ( $query->have_posts() ) {
            $query->the_post();
            echo hpg_get_post_card_html( get_the_ID() );
        }
    } else {
        echo '<p class="hpg-no-results">' . __( 'No items found that match your criteria.', 'hpg' ) . '</p>';
    }
    wp_reset_postdata();

    $html = ob_get_clean();
    wp_send_json_success( [ 'html' => $html ] );
}
add_action( 'wp_ajax_hpg_filter_posts', 'hpg_filter_posts_handler' );
add_action( 'wp_ajax_nopriv_hpg_filter_posts', 'hpg_filter_posts_handler' );

// 5. Shortcode
function hpg_render_grid_shortcode() {
    ob_start();

    // Get settings
    $options = get_option('hpg_settings');
    $posts_per_page = isset($options['posts_per_page']) ? intval($options['posts_per_page']) : 12;

    $initial_query_args = [
        'post_type' => 'post',
        'posts_per_page' => $posts_per_page,
        'post_status' => 'publish',
        'paged' => 1,
    ];

    $initial_query = new WP_Query($initial_query_args);

    // Enqueue scripts and pass data for this specific shortcode instance
    hpg_enqueue_load_more_scripts(true, $initial_query);

    ?>
    <div id="hpg-container" class="hpg-shortcode-instance">
        <form id="hpg-filters">
            <div class="hpg-filter-item hpg-search-item">
                <input type="search" name="search_filter" id="search_filter" placeholder="חפשו את כל מה שצריך..."/>
            </div>
            <div class="hpg-filter-item">
                <?php
                wp_dropdown_categories([
                    'taxonomy'        => 'class',
                    'name'            => 'class_filter',
                    'id'              => 'class_filter',
                    'show_option_all' => 'כל הכיתות',
                    'hierarchical'    => true,
                    'value_field'     => 'term_id',
                ]);
                ?>
            </div>
            <div class="hpg-filter-item">
                 <?php
                wp_dropdown_categories([
                    'taxonomy'        => 'subject',
                    'name'            => 'subject_filter',
                    'id'              => 'subject_filter',
                    'show_option_all' => 'כל התחומים',
                    'hierarchical'    => true,
                    'value_field'     => 'term_id',
                ]);
                ?>
            </div>
            <div class="hpg-filter-item hpg-clear-wrapper">
                <div class="hpg-clear-split">
                    <button type="button" class="hpg-dummy-button hpg-pill-button" aria-disabled="true">חיפוש</button>
                    <button type="button" id="hpg-randomize" class="hpg-circle-button" title="יותר מזל משכל" aria-label="ערבוב רנדומלי">
                        <svg class="hpg-circle-icon" viewBox="0 0 24 24" aria-hidden="true">
                            <path fill="currentColor" d="M9 21h6v-1H9v1zm3-19C7.48 2 4 5.48 4 9c0 2.38 1.19 4.47 3 5.74V17c0 .55.45 1 1 1h8c.55 0 1-.45 1-1v-2.26c1.81-1.27 3-3.36 3-5.74 0-3.52-3.48-7-7-7zm3.5 11.5l-.5.35V16H9v-2.15l-.5-.35C7.01 12.18 6 10.65 6 9c0-3.04 2.96-6 6-6s6 2.96 6 6c0 1.65-1.01 3.18-2.5 4.5z"/>
                        </svg>
                        <svg class="hpg-circle-progress" viewBox="0 0 36 36" aria-hidden="true" focusable="false">
                            <circle class="hpg-progress-path" cx="18" cy="18" r="14"></circle>
                        </svg>
                    </button>
                    <button type="button" id="hpg-clear-filters" class="hpg-pill-button" aria-label="נקה את כל הסינונים">נקה הכל</button>
                </div>
            </div>
        </form>

        <div id="hpg-results-container">
            <div id="hpg-loader" style="display: none;"><div class="spinner"></div></div>
            <?php
            $initial_query = new WP_Query([
                'post_type' => 'post',
                'posts_per_page' => $posts_per_page,
                'post_status' => 'publish',
            ]);
            if ( $initial_query->have_posts() ) {
                while ( $initial_query->have_posts() ) {
                    $initial_query->the_post();
                    echo hpg_get_post_card_html( get_the_ID() );
                }
            } else {
                echo '<p class="hpg-no-results">' . __( 'No items found.', 'hpg' ) . '</p>';
            }
            wp_reset_postdata();
            ?>
        </div>
         <?php
        // Add load more button if needed
        if ( $initial_query->max_num_pages > 1 ) {
            echo '<div class="hpg-load-more-container"><button id="hpg-load-more" class="hpg-load-more-button" data-query-vars=\'' . json_encode($initial_query_args) . '\'>טען עוד</button></div>';
        }
        ?>
    </div>
    <?php

    return ob_get_clean();
}
add_shortcode( 'homer_patuach_grid', 'hpg_render_grid_shortcode' );


// 6. Helper function to render a single post card
function hpg_get_post_card_html( $post_id ) {
    $post_url = get_permalink( $post_id );
    $thumbnail_url = has_post_thumbnail( $post_id ) ? get_the_post_thumbnail_url( $post_id, 'medium_large' ) : HPG_PLUGIN_URL . 'assets/placeholder.png'; // Make sure you have a placeholder image
    $title = get_the_title( $post_id );
    $date = get_the_date( 'j בM Y', $post_id );
    $average_rating = hpg_get_post_average_rating( $post_id );
    $rating_count = hpg_get_post_rating_count( $post_id );

    // Get subject term
    $subjects = get_the_terms( $post_id, 'subject' );
    $subject_name = '';
    if ( ! empty( $subjects ) && ! is_wp_error( $subjects ) ) {
        $subject_name = $subjects[0]->name;
    }

    $likes = hpg_get_post_likes( $post_id );
    $views = hpg_get_post_views( $post_id );
    $comments = get_comments_number( $post_id );

    // Define category icons using user-provided Emojis
    $category_icons = [
        'פעילות'      => '🎲',
        'מערך שיעור'  => '📝',
        'כלי דיגיטלי' => '⚙️',
        'תבנית'       => '🏗️'
    ];

    $type_icon_html = '';
    $post_categories = get_the_category($post_id);
    if (!empty($post_categories)) {
        foreach ($post_categories as $category) {
            if (isset($category_icons[$category->name])) {
                $type_icon_html = '<div class="hpg-card-type-icon" title="' . esc_attr($category->name) . '">' . $category_icons[$category->name] . '</div>';
                break; // Use the first matching category
            }
        }
    }

    // Prepare rating stars HTML
    $rating_html = '';
    if ($average_rating > 0) {
        $rating_percentage = ($average_rating / 5) * 100;
        $rating_html = '
        <div class="hpg-rating-stars-container" title="דירוג: ' . esc_attr($average_rating) . ' מתוך 5 (' . esc_attr($rating_count) . ' מדרגים)">
            <div class="hpg-rating-stars-background">★★★★★</div>
            <div class="hpg-rating-stars-foreground" style="width: ' . esc_attr($rating_percentage) . '%;">★★★★★</div>
        </div>';
    }


    ob_start();
    ?>
    <div class="hpg-card" data-post-id="<?php echo esc_attr($post_id); ?>">
        <div class="hpg-card-thumbnail">
            <a href="<?php echo esc_url($post_url); ?>">
                <?php if (has_post_thumbnail($post_id)) : ?>
                    <?php echo get_the_post_thumbnail($post_id, 'medium_large'); ?>
                <?php else : ?>
                    <div class="hpg-card-placeholder-thumb"></div>
                <?php endif; ?>
            </a>
        </div>
        <?php echo $rating_html; // Stars are now a direct child of the card for proper z-index stacking ?>
        <div class="hpg-card-content">
            <div class="hpg-card-meta">
                 <div class="hpg-card-meta-top">
                    <span class="hpg-card-date"><?php echo esc_html( $date ); ?></span>
                    <?php if ( $subject_name ) : ?>
                        <span class="hpg-card-subject-tag-content"><?php echo esc_html( $subject_name ); ?></span>
                    <?php endif; ?>
                </div>
                <h3 class="hpg-card-title"><a href="<?php echo esc_url( $post_url ); ?>"><?php echo esc_html( $title ); ?></a></h3>
            </div>
        </div>
        <div class="hpg-card-footer">
            <?php echo $type_icon_html; // Icon first to appear on the right in RTL ?>
            <div class="hpg-footer-meta">
                <span class="hpg-meta-item views-icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 10c-2.48 0-4.5-2.02-4.5-4.5S9.52 5.5 12 5.5s4.5 2.02 4.5 4.5-2.02 4.5-4.5 4.5zm0-7c-1.38 0-2.5 1.12-2.5 2.5s1.12 2.5 2.5 2.5 2.5-1.12 2.5-2.5-1.12-2.5-2.5-2.5z"/></svg> <?php echo esc_html( $views ); ?></span>
                <span class="hpg-meta-item comments-icon"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg> <?php echo esc_html( $comments ); ?></span>
                <span class="hpg-meta-item hpg-like-btn" data-post-id="<?php echo esc_attr( $post_id ); ?>">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
                    <span class="count"><?php echo esc_html( $likes ); ?></span>
                </span>

            </div>
        </div>
    </div>
    <?php
    return ob_get_clean();
}

/**
 * Helper function to render a single post card for the admin approval modal.
 * It reuses the main card structure but adds admin-specific action buttons.
 */
function hpg_get_pending_post_card_html( $post_id ) {
    ob_start();

    // Re-add rating count fetch here to ensure it's available in this context
    $rating_count = function_exists('hpg_get_post_rating_count') ? hpg_get_post_rating_count($post_id) : 0;
    
    // Use the main card function to get the base HTML
    // This ensures design consistency
    echo hpg_get_post_card_html($post_id);
    
    $card_html = ob_get_clean();

    // Now, let's inject our admin buttons. We'll replace the standard footer.
    $preview_link = get_preview_post_link($post_id);

    $admin_footer_actions = '
    <div class="hpg-pending-card-actions">
        <a href="' . esc_url($preview_link) . '" target="_blank" class="hpg-button hpg-button-preview">תצוגה מקדימה</a>
        <button class="hpg-button hpg-button-approve" data-post-id="' . esc_attr($post_id) . '">אשר</button>
    </div>';

    // Find the closing tag of hpg-card-footer and replace its content
    $card_html = preg_replace(
        '/<div class="hpg-card-footer">.*?<\/div>/s', // Regex to find the whole footer div
        '<div class="hpg-card-footer">' . $admin_footer_actions . '</div>', // Replace with our admin actions
        $card_html
    );

    // Also add a specific class to the main card for easier targeting
    $card_html = str_replace(
        'class="hpg-card"',
        'class="hpg-card hpg-pending-card"',
        $card_html
    );

    return $card_html;
}

// Add a placeholder image if needed
function hpg_plugin_activation() {
    $upload_dir = wp_upload_dir();
    $assets_dir = HPG_PLUGIN_DIR . 'assets';
    if ( ! file_exists( $assets_dir ) ) {
        wp_mkdir_p( $assets_dir );
    }
    // You should manually add a 'placeholder.png' to an 'assets' folder in your plugin directory.
}
register_activation_hook( __FILE__, 'hpg_plugin_activation' );


// 7. Related Posts Function
function hpg_render_related_posts( $post_id ) {
    $terms = get_the_terms( $post_id, 'subject' );
    if ( empty( $terms ) || is_wp_error( $terms ) ) {
        return;
    }

    $term_ids = wp_list_pluck( $terms, 'term_id' );

    $related_args = [
        'post_type'      => 'post',
        'posts_per_page' => 3,
        'post__not_in'   => [ $post_id ],
        'tax_query'      => [
            [
                'taxonomy' => 'subject',
                'field'    => 'term_id',
                'terms'    => $term_ids,
            ],
        ],
    ];

    $related_query = new WP_Query( $related_args );

    if ( $related_query->have_posts() ) {
        echo '<div class="hpg-related-posts-container">';
        echo '<h2 class="related-posts-title">אולי יעניין אותך גם...</h2>';
        echo '<div class="hpg-related-posts-grid">';
        while ( $related_query->have_posts() ) {
            $related_query->the_post();
            // We use the same function from our plugin to keep the design consistent
            echo hpg_get_post_card_html( get_the_ID() );
        }
        echo '</div>';
        echo '</div>';
    }
    wp_reset_postdata();
}

?>

<?php
/**
 * =================================================================
 * BUDDYPRESS INTEGRATION: Display user's posts on their profile.
 * =================================================================
 */

/**
 * Add a new "My Posts" tab to the user's profile.
 */
function hpg_setup_profile_nav() {
    // Check if BuddyPress is active
    if (!function_exists('buddypress')) {
        return;
    }

    global $bp;

    bp_core_new_nav_item( array(
        'name' => 'הפוסטים שלי',
        'slug' => 'my-posts',
        'screen_function' => 'hpg_my_posts_screen',
        'position' => 1,
        'parent_url'      => bp_loggedin_user_domain() . 'my-posts/',
        'default_subnav_slug' => 'my-posts'
    ) );
}
add_action( 'bp_setup_nav', 'hpg_setup_profile_nav' );

/**
 * The content of the "My Posts" tab.
 */
function hpg_my_posts_screen() {
    add_action( 'bp_template_content', 'hpg_my_posts_screen_content' );
    bp_core_load_template( apply_filters( 'bp_core_template_plugin', 'members/single/plugins' ) );
}

/**
 * Renders the list of posts for the user.
 */
function hpg_my_posts_screen_content() {
    $user_id = bp_displayed_user_id();
    
    $args = array(
        'author' => $user_id,
        'post_type' => 'post',
        'post_status' => array('publish', 'pending', 'draft'), // Show all statuses
        'posts_per_page' => -1, // Show all posts
    );

    $user_posts = new WP_Query($args);

    if ($user_posts->have_posts()) :
        echo '<h3>כל הפוסטים שהעלית:</h3>';
        
        // Use the same container as the main grid for consistent styling
        echo '<div id="hpg-results-container" class="hpg-profile-posts">';

        while ($user_posts->have_posts()) : $user_posts->the_post();
            // Reuse the post card HTML function from our plugin
            if (function_exists('hpg_get_post_card_html')) {
                echo '<div class="hpg-profile-post-item-wrapper">'; // Wrapper for card + button
                echo hpg_get_post_card_html(get_the_ID());
                
                // Use the standard WordPress capability check.
                // This will now work because we are granting 'edit_published_posts' to the role.
                if ( current_user_can('edit_post', get_the_ID()) ) {
                    $edit_url = get_edit_post_link( get_the_ID() );
                    if ( $edit_url ) {
                        // Use a pencil icon instead of text
                        $edit_button_svg = '<svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 0 24 24" width="24px" fill="#FFFFFF"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>';
                        echo '<a href="' . esc_url($edit_url) . '" class="hpg-profile-edit-button" title="ערוך פוסט">' . $edit_button_svg . '</a>';
                    }
                }
                echo '</div>'; // Close wrapper
            }
        endwhile;

        echo '</div>'; // End #hpg-results-container
        wp_reset_postdata();
    else :
        echo '<p>עדיין לא העלית פוסטים.</p>';
    endif;
} 

/**
 * =================================================================
 * SINGLE POST VIEW: Generate author box HTML.
 * =================================================================
 */

/**
 * Generates the HTML for the author box.
 */
function hpg_get_author_box_html($args = []) {
    $defaults = [
        'title' => ''
    ];
    $args = wp_parse_args($args, $defaults);

    $author_id = get_the_author_meta('ID');
    // For BuddyPress sites, point author link to the member's "my-posts" tab;
    // otherwise, fall back to the standard WP author archive URL.
    if ( function_exists('bp_core_get_user_domain') ) {
        $author_profile_url = trailingslashit( rtrim( bp_core_get_user_domain( $author_id ), '/' ) . '/my-posts' );
    } else {
        $author_profile_url = get_author_posts_url( $author_id );
    }
    
    // Using BuddyPress avatar if available, otherwise fallback to standard avatar
    if (function_exists('bp_core_fetch_avatar')) {
        $author_avatar = bp_core_fetch_avatar(array('item_id' => $author_id, 'type' => 'full', 'html' => false));
    } else {
        $author_avatar = get_avatar_url($author_id, ['size' => 150]);
    }

    $author_name = get_the_author();
    
    ob_start();
    ?>
    <aside class="hpg-author-box">
        <?php if (!empty($args['title'])) : ?>
            <h3 class="hpg-author-box-title"><?php echo esc_html($args['title']); ?></h3>
        <?php endif; ?>
        <div class="hpg-author-info">
             <a href="<?php echo esc_url($author_profile_url); ?>" class="hpg-author-avatar">
                <img src="<?php echo esc_url($author_avatar); ?>" alt="<?php echo esc_attr($author_name); ?>">
            </a>
            <h4 class="hpg-author-name"><a href="<?php echo esc_url($author_profile_url); ?>"><?php echo esc_html($author_name); ?></a></h4>
        </div>
        
        <?php if (function_exists('bp_follow_get_add_follow_button')) : ?>
             <div class="hpg-author-follow-button">
                <?php echo bp_follow_get_add_follow_button(array('leader_id' => $author_id, 'follower_id' => get_current_user_id())); ?>
            </div>
        <?php endif; ?>
    </aside>
    <?php
    return ob_get_clean();
} 

/**
 * =================================================================
 * TEMPLATE OVERRIDES
 * =================================================================
 */

/**
 * Load our custom grid template for various archive pages.
 * This includes custom taxonomies, categories, and tags.
 *
 * @param string $template The path of the template to include.
 * @return string The path of the template to include.
 */
function hpg_override_archive_template( $template ) {
    $is_target_archive = is_tax( ['collection', 'class', 'subject'] ) || is_category() || is_tag();

    if ( $is_target_archive ) {
        // Allow theme override
        $theme_template = locate_template( 'archive-grid-template.php' );
        if ( $theme_template ) {
            return $theme_template;
        }

        // Use plugin template
        $plugin_template = HPG_PLUGIN_DIR . 'archive-grid-template.php';
        if ( file_exists( $plugin_template ) ) {
            return $plugin_template;
        }
    }

    return $template;
}
add_filter( 'template_include', 'hpg_override_archive_template' );


/**
 * =================================================================
 * COLLECTIONS OVERVIEW GRID
 * =================================================================
 */

/**
 * Shortcode to display a grid of all collections.
 * [hpg_collections_grid]
 */
function hpg_render_collections_grid_shortcode() {
    ob_start();

    // Get all collection terms
    $collections = get_terms([
        'taxonomy'   => 'collection',
        'hide_empty' => true, // Only show collections with at least one post
    ]);

    if ( is_wp_error( $collections ) || empty( $collections ) ) {
        return '<p>לא נמצאו אוספים.</p>';
    }

    // --- Start: Subject Filter Chips ---
    $subject_ids_with_collections = [];
    foreach ($collections as $collection) {
        $subject_id = get_term_meta($collection->term_id, 'hpc_subject_id', true);
        if ($subject_id && is_numeric($subject_id)) {
            $subject_ids_with_collections[$subject_id] = $subject_id;
        }
    }

    if (!empty($subject_ids_with_collections)) {
        $subjects = get_terms([
            'taxonomy' => 'subject',
            'include'  => array_values($subject_ids_with_collections),
            'hide_empty' => true,
        ]);

        if (!is_wp_error($subjects) && !empty($subjects)) {
            echo '<div class="hpg-subject-filter-chips hpg-collections-overview-filters">';
            echo '<button class="hpg-subject-chip active" data-subject-id="all">הכל</button>';
            foreach ($subjects as $subject) {
                echo '<button class="hpg-subject-chip" data-subject-id="' . esc_attr($subject->term_id) . '">' . esc_html($subject->name) . '</button>';
            }
            echo '</div>';
        }
    }
    // --- End: Subject Filter Chips ---

    // Shuffle the collections for random display
    shuffle( $collections );

    echo '<div class="hpg-collections-overview-grid">';

    foreach ( $collections as $collection ) {
        // Get the creator (user) ID from term meta
        $creator_id = get_term_meta( $collection->term_id, 'hpc_user_id', true );
        if ( ! $creator_id ) {
            continue; // Skip if no creator is assigned
        }

        // Get creator's data
        $creator_data = get_userdata( $creator_id );
        if ( ! $creator_data ) {
            continue;
        }

        $creator_avatar_url = get_avatar_url( $creator_id, ['size' => 96] );
        $collection_url = get_term_link( $collection );
        $item_count = $collection->count;
        
        // Get collection meta
        $likes = function_exists('hpc_get_collection_likes') ? hpc_get_collection_likes( $collection->term_id ) : 0;
        $views = function_exists('hpc_get_collection_views') ? hpc_get_collection_views( $collection->term_id ) : 0;
        
        // Get the subject ID for the data attribute
        $subject_id = get_term_meta( $collection->term_id, 'hpc_subject_id', true );
        $data_subject_attr = $subject_id ? 'data-subject-id="' . esc_attr( $subject_id ) . '"' : 'data-subject-id="none"';

        // Get one post from the collection to feature its image
        $first_post_args = [
            'posts_per_page' => 1,
            'post_type'      => 'post',
            'post_status'    => 'publish',
            'tax_query'      => [
                [
                    'taxonomy' => 'collection',
                    'field'    => 'term_id',
                    'terms'    => $collection->term_id,
                ],
            ],
            'fields' => 'ids', // We only need the ID
        ];
        $post_query = new WP_Query( $first_post_args );
        $featured_image_url = HPG_PLUGIN_URL . 'assets/placeholder.png'; // Fallback
        if ( $post_query->have_posts() ) {
            $post_id = $post_query->posts[0];
            if ( has_post_thumbnail( $post_id ) ) {
                $featured_image_url = get_the_post_thumbnail_url( $post_id, 'medium_large' );
            }
        }
        wp_reset_postdata();

        ?>
        <div class="hpg-card hpg-collection-card" <?php echo $data_subject_attr; ?>>
            <div class="hpg-card-thumbnail">
                <a href="<?php echo esc_url( $collection_url ); ?>">
                    <div class="hpg-card-thumbnail-img" style="background-image: url('<?php echo esc_url($featured_image_url); ?>');"></div>
                </a>
            </div>
            <div class="hpg-card-content">
                <h3 class="hpg-card-title"><a href="<?php echo esc_url($collection_url); ?>"><?php echo esc_html($collection->name); ?></a></h3>
            </div>
            <div class="hpg-card-footer">
                 <div class="hpg-footer-meta">
                    <span class="hpg-meta-item" title="צפיות"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 10c-2.48 0-4.5-2.02-4.5-4.5S9.52 5.5 12 5.5s4.5 2.02 4.5 4.5-2.02 4.5-4.5 4.5zm0-7c-1.38 0-2.5 1.12-2.5 2.5s1.12 2.5 2.5 2.5 2.5-1.12 2.5-2.5-1.12-2.5-2.5-2.5z"/></svg> <?php echo esc_html( number_format_i18n($views) ); ?></span>
                    <span class="hpg-meta-item" title="לייקים"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg> <?php echo esc_html( number_format_i18n($likes) ); ?></span>
                     <span class="hpg-meta-item" title="פריטים">
                        <svg xmlns="http://www.w3.org/2000/svg" height="18px" viewBox="0 0 24 24" width="18px" fill="currentColor"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-1 12H5c-.55 0-1-.45-1-1V9c0-.55.45-1 1-1h14c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1z"/></svg>
                        <?php echo esc_html( $item_count ); ?>
                    </span>
                 </div>
                 <div class="hpg-collection-creator">
                    <img src="<?php echo esc_url( $creator_avatar_url ); ?>" alt="<?php echo esc_attr( $creator_data->display_name ); ?>" title="אוסף מאת: <?php echo esc_attr( $creator_data->display_name ); ?>" class="hpg-collection-creator-avatar">
                </div>
            </div>
        </div>
        <?php
    }

    echo '</div>'; // end .hpg-collections-overview-grid

    return ob_get_clean();
}
add_shortcode( 'hpg_collections_grid', 'hpg_render_collections_grid_shortcode' );


/**
 * =================================================================
 * ADMIN SETTINGS PAGE
 * =================================================================
 */

/**
 * Add a new admin menu item for settings.
 */
function hpg_add_admin_menu() {
    add_options_page(
        'Homer Patuach Grid Settings',
        'HP Grid',
        'manage_options',
        'homer-patuach-grid',
        'hpg_render_settings_page'
    );
}
add_action('admin_menu', 'hpg_add_admin_menu');

/**
 * Render the settings page content.
 */
function hpg_render_settings_page() {
    ?>
    <div class="wrap">
        <h1><?php echo esc_html(get_admin_page_title()); ?></h1>

        <div style="background: #fff; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
            <h2>אודות התוסף והשורטקודים</h2>
            <p>תוסף זה מספק את רשת הפוסטים הראשית, רשת האוספים, ואת טופס הוספת התוכן.</p>
            <h3>שורטקודים זמינים:</h3>
            <ul style="list-style: inside; padding-right: 20px;">
                <li><code>[homer_patuach_grid]</code> - מציג את רשת הפוסטים הראשית עם אפשרויות סינון.</li>
                <li><code>[hpg_collections_grid]</code> - מציג רשת של כל האוספים באתר.</li>
                <li><code>[hpg_add_post_button]</code> - מציג כפתור לפתיחת חלון קופץ להוספת פוסט חדש.</li>
            </ul>
        </div>
        
        <form action="options.php" method="post">
            <?php
            // Security fields
            settings_fields('hpg_settings_group');
            // Render the settings sections
            do_settings_sections('homer-patuach-grid');
            // Submit button
            submit_button('שמירת שינויים');
            ?>
        </form>
    </div>
    <?php
}

/**
 * Register settings, sections, and fields using the Settings API.
 */
function hpg_register_settings() {
    // Register the main setting group that will hold all our options
    register_setting(
        'hpg_settings_group',          // Option group. Must match settings_fields()
        'hpg_settings',                // Option name in wp_options table
        'hpg_settings_sanitize'        // Sanitization callback function
    );

    // Add a settings section
    add_settings_section(
        'hpg_main_settings_section',   // ID for the section
        'הגדרות כלליות',              // Title of the section
        null,                          // Callback for an optional description
        'homer-patuach-grid'           // Page slug where this section will be displayed
    );

    // Add a field for 'posts_per_page'
    add_settings_field(
        'posts_per_page',              // ID for the field
        'מספר פוסטים להצגה ראשונית', // Title of the field (label)
        'hpg_posts_per_page_render',   // Callback to render the field's HTML
        'homer-patuach-grid',          // Page slug
        'hpg_main_settings_section'    // Section ID where this field will be placed
    );

    // Add a field for 'all_collections_url'
    add_settings_field(
        'all_collections_url',         // ID for the field
        'כתובת עמוד "כל האוספים"',    // Title of the field (label)
        'hpg_all_collections_url_render', // Callback to render the field's HTML
        'homer-patuach-grid',          // Page slug
        'hpg_main_settings_section'    // Section ID
    );
}
add_action('admin_init', 'hpg_register_settings');

/**
 * Callback function to render the 'posts_per_page' input field.
 */
function hpg_posts_per_page_render() {
    // Get the saved options from the database
    $options = get_option('hpg_settings');
    // Set a default value if the option doesn't exist yet
    $posts_per_page = isset($options['posts_per_page']) ? $options['posts_per_page'] : 12;
    ?>
    <input type="number" name="hpg_settings[posts_per_page]" value="<?php echo esc_attr($posts_per_page); ?>" min="-1">
    <p class="description">כמה פוסטים יוצגו ברשת בעת טעינת העמוד. השתמש ב- <code>-1</code> כדי להציג את כל הפוסטים (לא מומלץ לביצועים).</p>
    <?php
}

/**
 * Callback function to render the 'all_collections_url' input field
 */
function hpg_all_collections_url_render() {
    $options = get_option('hpg_settings');
    $url = isset($options['all_collections_url']) ? $options['all_collections_url'] : '';
    ?>
    <input type="url" name="hpg_settings[all_collections_url]" value="<?php echo esc_attr($url); ?>" class="regular-text">
    <p class="description">הדבק כאן את הכתובת המלאה של העמוד בו שמת את השורטקוד <code>[hpg_collections_grid]</code>. כפתור "חזרה לכל האוספים" יופיע בעמודי אוסף בודדים.</p>
    <?php
}

/**
 * Callback function to sanitize the settings before saving.
 */
function hpg_settings_sanitize($input) {
    $sanitized_input = [];
    if (isset($input['posts_per_page'])) {
        // Ensure the value is an integer
        $sanitized_input['posts_per_page'] = intval($input['posts_per_page']);
    }
    if (isset($input['all_collections_url'])) {
        $sanitized_input['all_collections_url'] = esc_url_raw($input['all_collections_url']);
    }
    return $sanitized_input;
}


/**
 * =================================================================
 * ONE-TIME CLEANUP SCRIPT for duplicate content
 * =================================================================
 */

/**
 * Sets the default role for new user registrations to 'contributor'.
 */
function hpg_set_default_role_to_contributor( $role ) {
    return 'contributor';
}
add_filter( 'bp_new_user_default_role', 'hpg_set_default_role_to_contributor' );
add_filter( 'pre_option_default_role', 'hpg_set_default_role_to_contributor' );

/**
 * Ensures contributors can edit their published posts and upload files.
 * This runs on 'init' to ensure the role always has the correct capabilities.
 */
function hpg_add_contributor_capabilities() {
    $role = get_role('contributor');
    if ($role) {
        if (!$role->has_cap('upload_files')) {
            $role->add_cap('upload_files');
        }
        // This is the key capability to allow users to edit posts after they are published.
        if (!$role->has_cap('edit_published_posts')) {
            $role->add_cap('edit_published_posts');
        }
    }
}
add_action('init', 'hpg_add_contributor_capabilities');


/**
 * Adds admin notices for scripts.
 */
function hpg_scripts_admin_notices() {
    global $pagenow;
    if ( $pagenow != 'plugins.php' || !current_user_can('manage_options') ) {
        return;
    }

    // Notice for content cleanup
    if ( !get_option('hpg_cleanup_notice_dismissed') ) {
        $cleanup_url = wp_nonce_url( admin_url('admin.php?hpg_cleanup_duplicates=true'), 'hpg_cleanup_nonce' );
        echo '<div class="notice notice-info is-dismissible hpg-cleanup-notice">';
        echo '<p><strong>Homer Patuach Grid Plugin:</strong> A one-time cleanup is available to fix duplicate content in old posts.</p>';
        echo '<p><a href="' . esc_url($cleanup_url) . '" class="button button-secondary">Run Content Cleanup Script</a></p>';
        echo '</div>';
    }

    // The user upgrade notice is now removed as the role should be handled.
}
add_action( 'admin_notices', 'hpg_scripts_admin_notices' );


/**
 * Handles dismissing admin notices via AJAX.
 */
function hpg_dismiss_admin_notice() {
    if ( !wp_verify_nonce( $_POST['nonce'], 'hpg_dismiss_nonce' ) || !current_user_can('manage_options') ) {
        wp_send_json_error('Security check failed.');
        return;
    }

    // Only handle the cleanup notice now
    if (isset($_POST['notice_type']) && sanitize_text_field($_POST['notice_type']) === 'cleanup' ) {
         update_option( 'hpg_cleanup_notice_dismissed', true );
    }
    
    wp_send_json_success();
}
add_action( 'wp_ajax_hpg_dismiss_notice', 'hpg_dismiss_admin_notice' );

/**
 * Adds JS to handle the dismiss notice buttons.
 */
function hpg_admin_notice_js() {
    global $pagenow;
    if ( $pagenow == 'plugins.php' ) {
        $dismiss_nonce = wp_create_nonce( "hpg_dismiss_nonce" );
        ?>
        <script type="text/javascript">
        jQuery(function($) {
            $(document).on('click', '.hpg-cleanup-notice .notice-dismiss', function() {
                $.post(ajaxurl, {
                    action: 'hpg_dismiss_notice',
                    nonce: '<?php echo $dismiss_nonce; ?>',
                    notice_type: 'cleanup'
                });
            });
        });
        </script>
        <?php
    }
}
add_action( 'admin_footer', 'hpg_admin_notice_js' );


/**
 * The actual cleanup script logic for duplicate content.
 */
function hpg_run_content_cleanup_script() {
    if ( ! isset( $_GET['hpg_cleanup_duplicates'] ) ) {
        return;
    }

    if ( ! current_user_can( 'manage_options' ) || ! isset( $_GET['_wpnonce'] ) || ! wp_verify_nonce( $_GET['_wpnonce'], 'hpg_cleanup_nonce' ) ) {
        wp_die( 'Security check failed.' );
    }

    if ( ! function_exists('get_field') ) {
        wp_die('ACF plugin is required for this script to work.');
    }

    // Mark the notice as dismissed so it doesn't show again
    update_option( 'hpg_cleanup_notice_dismissed', true );

    $updated_posts_count = 0;
    $args = array( 'post_type' => 'post', 'posts_per_page' => -1, 'post_status' => 'any' );
    $all_posts = new WP_Query( $args );

    if ( $all_posts->have_posts() ) {
        while ( $all_posts->have_posts() ) {
            $all_posts->the_post();
            $post_id = get_the_ID();

            // Using get_post_field directly is more reliable than get_the_content inside a loop
            $main_content = get_post_field('post_content', $post_id);
            $intro_content = get_field( 'post_intro', $post_id );

            if ( is_string($main_content) && is_string($intro_content) && !empty(trim($main_content)) ) {
                if ( trim($main_content) === trim($intro_content) ) {
                    $post_update_args = array( 'ID' => $post_id, 'post_content' => '' );
                    wp_update_post( $post_update_args );
                    $updated_posts_count++;
                }
            }
        }
        wp_reset_postdata();
    }

    $message = sprintf( 'Cleanup script finished! %d posts had their main content cleared because it was identical to the intro field.', $updated_posts_count );
    wp_die( $message, 'Cleanup Complete', ['back_link' => true] );
}
add_action( 'admin_init', 'hpg_run_content_cleanup_script' ); 

/**
 * The actual user upgrade script logic.
 */
function hpg_run_user_upgrade_script() {
    if ( ! isset( $_GET['hpg_upgrade_users'] ) ) {
        return;
    }

    if ( ! current_user_can( 'manage_options' ) || ! isset( $_GET['_wpnonce'] ) || ! wp_verify_nonce( $_GET['_wpnonce'], 'hpg_upgrade_users_nonce' ) ) {
        wp_die( 'Security check failed.' );
    }

    update_option( 'hpg_user_upgrade_notice_dismissed', true );

    $upgraded_users_count = 0;
    $users = get_users( array( 'role' => 'subscriber' ) );

    foreach ( $users as $user ) {
        $user->set_role( 'contributor' );
        $upgraded_users_count++;
    }

    $message = sprintf( 'User role upgrade script finished! %d users were upgraded from Subscriber to Contributor.', $upgraded_users_count );
    wp_die( $message, 'Upgrade Complete', ['back_link' => true] );
}
add_action( 'admin_init', 'hpg_run_user_upgrade_script' ); 

/**
 * =================================================================
 * ADMIN PENDING POSTS BELL
 * =================================================================
 */

/**
 * Add a notification bell to the admin bar for pending posts.
 */
function hpg_add_pending_posts_bell($wp_admin_bar) {
    if ( !current_user_can('edit_others_posts') ) {
        return;
    }

    $pending_count = wp_count_posts()->pending;

    // Using a white SVG icon for the bell
    $bell_svg = '<svg class="hpg-bell-svg" xmlns="http://www.w3.org/2000/svg" height="22px" viewBox="0 0 24 24" width="22px" fill="#ffffff"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zm-2 1H8v-6c0-2.21 1.79-4 4-4s4 1.79 4 4v6z"/></svg>';

    // The 'hpg-approval-bell' class is the trigger for our JS
    $title = '<span class="hpg-approval-bell">' . $bell_svg . '<span class="ab-label hpg-pending-count">' . $pending_count . '</span></span>';

    $wp_admin_bar->add_node(array(
        'id'    => 'hpg-pending-posts-bell',
        'title' => $title,
        'href'  => '#',
        'meta'  => array(
            'title' => 'פוסטים ממתינים לאישור',
            'class' => 'hpg-bell-node' . ($pending_count > 0 ? ' hpg-has-pending' : '')
        ),
    ));
}
add_action('admin_bar_menu', 'hpg_add_pending_posts_bell', 999);

/**
 * Shortcode to display the approval bell.
 * [hpg_approval_bell]
 */
function hpg_approval_bell_shortcode() {
    if ( !is_user_logged_in() || !current_user_can('edit_others_posts') ) {
        return ''; // Return empty if user doesn't have permissions
    }

    $pending_count = wp_count_posts()->pending;
    $has_pending_class = $pending_count > 0 ? ' hpg-has-pending' : '';

    ob_start();
    ?>
    <a href="#" class="hpg-approval-bell hpg-shortcode-bell<?php echo $has_pending_class; ?>" title="פוסטים ממתינים לאישור">
        <svg class="hpg-bell-svg" xmlns="http://www.w3.org/2000/svg" height="22px" viewBox="0 0 24 24" width="22px" fill="#ffffff"><path d="M0 0h24v24H0V0z" fill="none"/><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.9 2 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2zm-2 1H8v-6c0-2.21 1.79-4 4-4s4 1.79 4 4v6z"/></svg>
        <span class="hpg-pending-count"><?php echo esc_html($pending_count); ?></span>
    </a>
    <?php
    return ob_get_clean();
}
add_shortcode('hpg_approval_bell', 'hpg_approval_bell_shortcode');


/**
 * Enqueues scripts and styles for the "Load More" functionality.
 * Now can be called directly and conditionally.
 *
 * @param bool $is_shortcode To indicate if we are in a shortcode context.
 * @param WP_Query|null $query_obj The query object to extract parameters from.
 */
function hpg_enqueue_load_more_scripts($is_shortcode = false, $query_obj = null) {
    // This is the definitive fix: Never run this function on a search results page.
    if (is_search()) {
        return;
    }

    global $wp_query;
    $load_scripts = false;
    $the_query = null;

    if ($is_shortcode && $query_obj) {
        $load_scripts = true;
        $the_query = $query_obj;
    } elseif (is_tax('collection')) { // Load on specific archives, but NOT search
        $load_scripts = true;
        $the_query = $wp_query;
    }

    if ($load_scripts && $the_query) {
        wp_enqueue_script(
            'hpg-load-more',
            plugin_dir_url( __FILE__ ) . 'assets/js/load-more.js',
            array( 'jquery' ),
            HPG_VERSION,
            true
        );

        // Pass data to the script.
        wp_localize_script(
            'hpg-load-more',
            'hpg_load_more_params',
            array(
                'ajax_url' => admin_url( 'admin-ajax.php' ),
                'query_vars' => json_encode( $the_query->query_vars ), // Use query_vars from the correct query
                'current_page' => get_query_var( 'paged' ) ? get_query_var( 'paged' ) : 1,
                'max_page' => $the_query->max_num_pages,
                'nonce' => wp_create_nonce('hpg-load-more-nonce'),
                'is_shortcode' => $is_shortcode,
            )
        );
    }
}
//add_action( 'wp_enqueue_scripts', 'hpg_enqueue_load_more_scripts' );


/**
 * AJAX handler for loading more posts.
 */
function hpg_load_more_posts_ajax_handler() {
    // Verify nonce
    if ( ! isset( $_POST['nonce'] ) || ! wp_verify_nonce( $_POST['nonce'], 'hpg-load-more-nonce' ) ) {
        wp_die( 'Security check failed.' );
    }

    $page = isset($_POST['page']) ? intval($_POST['page']) : 1;
    $is_shortcode = isset($_POST['is_shortcode']) && $_POST['is_shortcode'] === 'true';
    
    $args = [];

    if ($is_shortcode) {
        // Parse the serialized form data from the shortcode filters
        parse_str($_POST['query'], $form_data);
        
        $args = [
            'post_type'      => 'post',
            'post_status'    => 'publish',
            'posts_per_page' => isset(get_option('hpg_settings')['posts_per_page']) ? intval(get_option('hpg_settings')['posts_per_page']) : 12,
            'paged'          => $page,
        ];

        // Handle search query
        if ( ! empty( $form_data['search_filter'] ) ) {
            $args['s'] = sanitize_text_field( $form_data['search_filter'] );
        }

        // Handle taxonomies
        $args['tax_query'] = ['relation' => 'AND'];
        if ( ! empty( $form_data['class_filter'] ) && intval( $form_data['class_filter'] ) > 0 ) {
            $args['tax_query'][] = [
                'taxonomy' => 'class',
                'field'    => 'term_id',
                'terms'    => intval( $form_data['class_filter'] ),
            ];
        }
        if ( ! empty( $form_data['subject_filter'] ) && intval( $form_data['subject_filter'] ) > 0 ) {
            $args['tax_query'][] = [
                'taxonomy' => 'subject',
                'field'    => 'term_id',
                'terms'    => intval( $form_data['subject_filter'] ),
            ];
        }

    } else {
        // Handle archive pages (original logic)
        $args = json_decode( stripslashes( $_POST['query'] ), true );
        $args['paged'] = $page;
        $args['post_status'] = 'publish';
    }

    $query = new WP_Query( $args );

    if ( $query->have_posts() ) {
        while ( $query->have_posts() ) {
            $query->the_post();
            if ( function_exists( 'hpg_get_post_card_html' ) ) {
                echo hpg_get_post_card_html( get_the_ID() );
            }
        }
    }
    wp_die();
}
add_action( 'wp_ajax_hpg_load_more', 'hpg_load_more_posts_ajax_handler' );
add_action( 'wp_ajax_nopriv_hpg_load_more', 'hpg_load_more_posts_ajax_handler' );

/**
 * Overrides the default search template with our custom grid template.
 *
 * @param string $template The path of the template to include.
 * @return string The path of the modified template to include.
 */
function hpg_override_search_template( $template ) {
    if ( is_search() ) {
        $plugin_template = HPG_PLUGIN_DIR . 'search-grid-template.php';
        if ( file_exists( $plugin_template ) ) {
            return $plugin_template;
        }
    }
    return $template;
}
add_filter( 'template_include', 'hpg_override_search_template' );

/**
 * Translates specific strings in breadcrumbs.
 *
 * @param string $translation The translated text.
 * @param string $text The original text.
 * @param string $domain The text domain.
 * @return string The modified translated text.
 */
function hpg_translate_breadcrumbs_text( $translation, $text, $domain ) {
    if ( 'default' === $domain && 'Search results for' === $text ) {
        return 'תוצאות חיפוש עבור';
    }
    return $translation;
}
add_filter( 'gettext', 'hpg_translate_breadcrumbs_text', 20, 3 );

/**
 * Translates the archive page titles to Hebrew.
 *
 * @param string $title The original archive title.
 * @return string The translated archive title.
 */
function hpg_translate_archive_title( $title ) {
    if ( is_category() ) {
        $title = single_cat_title( 'קטגוריה: ', false );
    } elseif ( is_tag() ) {
        $title = single_tag_title( 'תגית: ', false );
    } elseif ( is_tax('subject') ) {
        $title = single_term_title( 'תחום דעת: ', false );
    } elseif ( is_tax('class') ) {
        $title = single_term_title( 'כיתה: ', false );
    } elseif ( is_tax('collection') ) {
        $title = single_term_title( 'אוסף: ', false );
    }
    return $title;
}
add_filter( 'get_the_archive_title', 'hpg_translate_archive_title' );

/**
 * Changes the number of posts per page for archives and search results.
 *
 * @param WP_Query $query The WP_Query instance.
 */
function hpg_change_archive_posts_per_page( $query ) {
    // We only target the search query now, as archives are handled by WP settings.
    if ( ! is_admin() && $query->is_main_query() && is_search() ) {
        $query->set( 'posts_per_page', 12 );
    }
}
add_action( 'pre_get_posts', 'hpg_change_archive_posts_per_page' );

/*
function hpg_display_intro_on_single_post($content) {
    if (is_single() && in_the_loop() && is_main_query()) {
        $intro = get_field('post_intro', get_the_ID());
        if ($intro) {
            $clickable_intro = '<div class="hpg-single-post-intro">' . wpautop(make_clickable($intro)) . '</div>';
            return $clickable_intro . $content;
        }
    }
    return $content;
}
add_filter('the_content', 'hpg_display_intro_on_single_post');
*/

add_action('init', 'hpg_retroactive_linkify_intro');
function hpg_retroactive_linkify_intro() {
    if (isset($_GET['hpg_retro_linkify']) && $_GET['hpg_retro_linkify'] == '1' && current_user_can('manage_options')) {
        $args = array(
            'post_type' => 'post',
            'posts_per_page' => -1,
            'post_status' => 'any',
            'fields' => 'ids'
        );

        $post_ids = get_posts($args);
        $updated_count = 0;

        foreach ($post_ids as $post_id) {
            $intro = get_field('post_intro', $post_id, false); // Get raw value
            if ($intro && is_string($intro)) {
                $new_intro = make_clickable($intro);
                if ($new_intro !== $intro) {
                    update_field('post_intro', $new_intro, $post_id);
                    $updated_count++;
                }
            }
        }

        wp_die(sprintf('Updated %d posts.', $updated_count));
    }
}