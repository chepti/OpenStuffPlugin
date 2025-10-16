# מדריך התקנה מהיר - תוסף Chrome חומר פתוח

<div dir="rtl">

## 📦 מה נוצר?

תוסף Chrome מלא ומוכן לשימוש עם כל התכונות הבאות:

### ✅ קבצים שנוצרו

```
OpenStuffPlugin/
├── manifest.json          # הגדרות תוסף Manifest V3
├── popup.html            # ממשק משתמש RTL מלא
├── popup.js              # לוגיקה מלאה (893 שורות)
├── background.js         # Service Worker לצילומי מסך
├── content.js            # Overlay לבחירת איזור
├── styles.css            # עיצוב RTL מותאם לאתר
├── assets/
│   ├── icon16.png        # אייקון 16x16
│   ├── icon48.png        # אייקון 48x48
│   └── icon128.png       # אייקון 128x128
├── README.md             # תיעוד מלא (400+ שורות)
├── .gitignore
└── package.json
```

## 🚀 התקנה מהירה

### שלב 1: הורדת הקבצים

הקבצים כבר נמצאים בתיקייה:
```
T:\CURSOR2\OpenStuffPlugin\
```

### שלב 2: הגדרת WordPress

**פתח את `functions.php` של ה-Theme והוסף:**

```php
<?php
/**
 * 1. יצירת JWT אוטומטית למשתמשים מחוברים
 */
add_action('init', function() {
    if (!is_user_logged_in()) {
        return;
    }
    
    if (isset($_COOKIE['wp_jwt_token'])) {
        return;
    }
    
    $user = wp_get_current_user();
    $issuedAt = time();
    $expire = $issuedAt + (7 * DAY_IN_SECONDS);
    
    $token = array(
        'iss' => get_bloginfo('url'),
        'iat' => $issuedAt,
        'exp' => $expire,
        'data' => array(
            'user' => array(
                'id' => $user->ID
            )
        )
    );
    
    try {
        $jwt = Firebase\JWT\JWT::encode($token, JWT_AUTH_SECRET_KEY, 'HS256');
        
        setcookie('wp_jwt_token', $jwt, array(
            'expires' => $expire,
            'path' => '/',
            'domain' => '.openstuff.co.il',
            'secure' => true,
            'httponly' => false,
            'samesite' => 'None'
        ));
    } catch (Exception $e) {
        error_log('JWT Creation Error: ' . $e->getMessage());
    }
});

/**
 * 2. הפעלת REST API לטקסונומיות
 */
add_action('rest_api_init', function() {
    register_rest_field('post', 'classes', array(
        'get_callback' => function($post) {
            return wp_get_post_terms($post['id'], 'classes', array('fields' => 'ids'));
        },
        'update_callback' => function($value, $post) {
            wp_set_post_terms($post->ID, $value, 'classes');
        }
    ));
    
    register_rest_field('post', 'subjects', array(
        'get_callback' => function($post) {
            return wp_get_post_terms($post['id'], 'subjects', array('fields' => 'ids'));
        },
        'update_callback' => function($value, $post) {
            wp_set_post_terms($post->ID, $value, 'subjects');
        }
    ));
});

/**
 * 3. CORS headers
 */
add_action('rest_api_init', function() {
    remove_filter('rest_pre_serve_request', 'rest_send_cors_headers');
    add_filter('rest_pre_serve_request', function($value) {
        header('Access-Control-Allow-Origin: *');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Authorization, Content-Type');
        return $value;
    });
});

/**
 * 4. רישום טקסונומיות
 */
function register_classes_taxonomy() {
    register_taxonomy('classes', 'post', array(
        'labels' => array('name' => 'כיתות', 'singular_name' => 'כיתה'),
        'hierarchical' => false,
        'public' => true,
        'show_ui' => true,
        'show_in_rest' => true,
        'rest_base' => 'classes'
    ));
}
add_action('init', 'register_classes_taxonomy');

function register_subjects_taxonomy() {
    register_taxonomy('subjects', 'post', array(
        'labels' => array('name' => 'תחומי דעת', 'singular_name' => 'תחום דעת'),
        'hierarchical' => false,
        'public' => true,
        'show_ui' => true,
        'show_in_rest' => true,
        'rest_base' => 'subjects'
    ));
}
add_action('init', 'register_subjects_taxonomy');
```

**⚠️ חשוב:** 
- **העתק בדיוק את הקוד לעיל** - בלי לשנות את הסימנים
- **אל תשתמש ב-[ ]** - רק ב-array() בשפת PHP זו
- **אל תשתמש ב-backticks** - רק במחרוזות רגילות עם ' או "

**הוסף ל-`wp-config.php`:**
```php
define('JWT_AUTH_SECRET_KEY', 'YOUR-RANDOM-SECRET-KEY-HERE');
define('JWT_AUTH_CORS_ENABLE', true);
```

**הוסף ל-`.htaccess`:**
```apache
RewriteEngine On
RewriteCond %{HTTP:Authorization} ^(.*)
RewriteRule ^(.*) - [E=HTTP_AUTHORIZATION:%1]
```

### שלב 3: התקנת התוסף בכרום

1. פתח Chrome
2. עבור ל: `chrome://extensions`
3. הפעל "מצב מפתח" (Developer mode)
4. לחץ "טען תוסף לא ארוז" (Load unpacked)
5. בחר תיקייה: `T:\CURSOR2\OpenStuffPlugin`
6. ✅ התוסף מותקן!

## 🎯 בדיקת התוסף

1. התחבר לאתר: https://openstuff.co.il
2. גלוש לאיזה דף (למשל YouTube)
3. לחץ על אייקון התוסף
4. אמור לראות: "מחובר כ-[שמך]"

## 🔧 בדיקות שכדאי לבצע

- [ ] אימות מצליח (מוצג שם המשתמש)
- [ ] בחירת כיתה ותחום דעת
- [ ] מילוי כותרת ותיאור
- [ ] צילום מסך (בחירת איזור)
- [ ] שמירה כ-draft
- [ ] שמירה כ-publish
- [ ] בדיקת הפוסט באתר

## ⚠️ בעיות נפוצות

**"נראה שלא התחברת לאתר"**
→ התחבר דרך Google Sign-In באתר תחילה

**"Repository not found" ב-Git**
→ צור repository חדש ב-GitHub בשם `OpenStuffPlugin` תחילה

**שגיאת CORS**
→ בדוק שהקוד ב-functions.php נוסף כראוי

## 📤 העלאה ל-GitHub

```bash
# ודא שה-repository קיים ב-GitHub תחילה!
# עבור ל: https://github.com/new
# צור repository בשם: OpenStuffPlugin

cd T:\CURSOR2\OpenStuffPlugin
git remote add origin https://github.com/chepti/OpenStuffPlugin.git
git branch -M main
git push -u origin main
```

## 📞 תמיכה

שאלות? בעיות?
- קרא את `README.md` המפורט
- בדוק Console של Chrome: F12 → Console
- בדוק WordPress Debug Log

---

**גרסה:** 1.0.0  
**תאריך:** אוקטובר 2025

</div>

