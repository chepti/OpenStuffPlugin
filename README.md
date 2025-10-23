# תוסף Chrome - חומר פתוח | שמירה מהירה

<div dir="rtl">

תוסף Chrome (Manifest V3) לשמירה מהירה של תוכן חינוכי כפוסטים באתר [חומר פתוח](https://openstuff.co.il).

## 🎯 מטרת התוסף

לאפשר למורים לשמור תוכן חינוכי מהאינטרנט במהירות:
- **גלישה** → מצא משהו מעניין
- **קליק** על התוסף
- **מילוי מינימלי** של פרטים
- **שמירה** ✓

התוסף זוכר את "קבוצות הלימוד" של המורה (כיתה + תחום דעת) לחיסכון בזמן.

## ✨ תכונות עיקריות

- ✅ **אימות JWT** - חיבור אוטומטי למשתמשים מחוברים לאתר
- ✅ **קבוצות לימוד שמורות** - שמירת עד 10 צירופי כיתה+תחום דעת מועדפים
- ✅ **צילום מסך מתקדם** - בחירת איזור ספציפי מהדף (כמו Snipping Tool)
- ✅ **זיהוי פלטפורמה אוטומטי** - YouTube, Kahoot, Wordwall ועוד
- ✅ **שמירה פרטית/ציבורית** - עד 10 פוסטים פרטיים במקביל
- ✅ **ממשק עברי מלא** - RTL, גופן Rubik, עיצוב מותאם לאתר

## 📦 התקנה

### שלב 1: הגדרות בצד WordPress

#### א. התקנת ספריית JWT (אם עדיין לא מותקנת)

```bash
composer require firebase/php-jwt
```

#### ב. הוספת קוד ל-`wp-config.php`

```php
// מפתח סודי ל-JWT (צור מחרוזת אקראית חזקה)
define('JWT_AUTH_SECRET_KEY', 'YOUR-RANDOM-SECRET-KEY-HERE-CHANGE-THIS');
define('JWT_AUTH_CORS_ENABLE', true);
```

**ליצירת מפתח חזק:**
```bash
openssl rand -base64 64
```

#### ג. הוספת קוד ל-`.htaccess` (בשורש האתר)

```apache
# JWT Authorization Header
RewriteEngine On
RewriteCond %{HTTP:Authorization} ^(.*)
RewriteRule ^(.*) - [E=HTTP_AUTHORIZATION:%1]
```

#### ד. הוספת קוד ל-`functions.php` של ה-Theme

```php
<?php
/**
 * יצירת JWT אוטומטית למשתמשים מחוברים
 */
add_action('init', function() {
    if (!is_user_logged_in()) {
        return;
    }
    
    // בדיקה אם JWT כבר קיים
    if (isset($_COOKIE['wp_jwt_token'])) {
        return;
    }
    
    $user = wp_get_current_user();
    $issuedAt = time();
    $expire = $issuedAt + (7 * DAY_IN_SECONDS);
    
    $token = [
        'iss' => get_bloginfo('url'),
        'iat' => $issuedAt,
        'exp' => $expire,
        'data' => [
            'user' => [
                'id' => $user->ID
            ]
        ]
    ];
    
    try {
        $jwt = \Firebase\JWT\JWT::encode($token, JWT_AUTH_SECRET_KEY, 'HS256');
        
        setcookie('wp_jwt_token', $jwt, [
            'expires' => $expire,
            'path' => '/',
            'domain' => '.openstuff.co.il',
            'secure' => true,
            'httponly' => false,
            'samesite' => 'None'
        ]);
    } catch (Exception $e) {
        error_log('JWT Creation Error: ' . $e->getMessage());
    }
});

/**
 * הפעלת REST API לטקסונומיות מותאמות אישית
 */
add_action('rest_api_init', function() {
    // תמיכה בטקסונומיית 'classes' (כיתות)
    register_rest_field('post', 'classes', [
        'get_callback' => function($post) {
            return wp_get_post_terms($post['id'], 'classes', ['fields' => 'ids']);
        },
        'update_callback' => function($value, $post) {
            if (!is_array($value)) {
                $value = [$value];
            }
            wp_set_post_terms($post->ID, $value, 'classes');
        },
        'schema' => [
            'description' => 'כיתות',
            'type' => 'array',
            'items' => ['type' => 'integer']
        ]
    ]);
    
    // תמיכה בטקסונומיית 'subjects' (תחומי דעת)
    register_rest_field('post', 'subjects', [
        'get_callback' => function($post) {
            return wp_get_post_terms($post['id'], 'subjects', ['fields' => 'ids']);
        },
        'update_callback' => function($value, $post) {
            if (!is_array($value)) {
                $value = [$value];
            }
            wp_set_post_terms($post->ID, $value, 'subjects');
        },
        'schema' => [
            'description' => 'תחומי דעת',
            'type' => 'array',
            'items' => ['type' => 'integer']
        ]
    ]);
});

/**
 * אישור CORS לבקשות מהתוסף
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

## ה. קוד PHP להדבקה (ללא backticks!)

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
            if (!is_array($value)) {
                $value = array($value);
            }
            wp_set_post_terms($post->ID, $value, 'classes');
        }
    ));
    
    register_rest_field('post', 'subjects', array(
        'get_callback' => function($post) {
            return wp_get_post_terms($post['id'], 'subjects', array('fields' => 'ids'));
        },
        'update_callback' => function($value, $post) {
            if (!is_array($value)) {
                $value = array($value);
            }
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

### שלב 2: התקנת התוסף בכרום

1. הורד או שכפל את התיקייה `OpenStuffPlugin`
2. פתח Chrome ועבור ל: `chrome://extensions`
3. הפעל "מצב מפתח" (Developer mode) בפינה הימנית העליונה
4. לחץ על "טען תוסף לא ארוז" (Load unpacked)
5. בחר את תיקיית `OpenStuffPlugin`
6. התוסף יופיע ברשימת התוספים ✓

### שלב 3: יצירת אייקונים

אייקוני SVG נוצרו אוטומטית, אך Chrome עובד טוב יותר עם PNG:

**אפשרות 1: יצירה אוטומטית (אם יש Node.js + canvas)**
```bash
npm install canvas
node create_png_icons.js
```

**אפשרות 2: יצירה ידנית בדפדפן**
1. פתח את `create_icons.html` בדפדפן
2. לחץ על כפתורי ההורדה (16x16, 48x48, 128x128)
3. שמור את הקבצים בתיקיית `assets/`

## 🚀 שימוש בתוסף

### זרימת עבודה בסיסית

1. **גלוש לדף מעניין** (למשל סרטון ביוטיוב, משחק בWordwall)
2. **לחץ על אייקון התוסף** בסרגל הכלים
3. **בחר קבוצת לימוד** (או הגדר כיתה + תחום דעת)
4. **מלא פרטים:**
   - כותרת (חובה)
   - תיאור (120+ תווים, חובה)
   - תגיות (אופציונלי)
   - תמונה (צלם מסך או העלה קובץ)
   - קרדיטס (אופציונלי)
5. **שמור:**
   - **"שמור לי בצד"** - פוסט פרטי (draft) - עד 10 במקביל
   - **"פרסם לכולם"** - פוסט ציבורי מיידי

### תכונות מתקדמות

#### צילום מסך מתקדם
1. לחץ על "צלם מסך מהדף"
2. התוסף יפתח overlay על הדף
3. **גרור עם העכבר** לבחירת איזור
4. שחרר - התמונה נשמרה!
5. **ESC** לביטול

#### קבוצות לימוד
- התוסף זוכר עד **10 קבוצות** אחרונות
- הקבוצה האחרונה מסומנת ב-✓
- מוצגת תדירות שימוש (למשל: "ח - מתמטיקה (15 פעמים)")
- סנכרון אוטומטי בין מכשירים (Chrome Sync)

#### מגבלת 10 פוסטים פרטיים
- מונה חי: "נותרו X/10 שמירות פרטיות"
- צבע אזהרה ב-3 פוסטים אחרונים
- כפתור חסום כשהגעת ל-10
- פרסם פוסטים כדי לפנות מקום

## 📋 שדות ACF נתמכים

התוסף ממפה את השדות הבאים:

| שדה בטופס | שדה ACF | סוג |
|-----------|---------|-----|
| תיאור קצר | `post_intro` | Text Area |
| קישור מקור | `post_link` | URL |
| פלטפורמה | `post_platform` | Text |
| קרדיטס | `post_credit` | Text |
| דירוג | `post_rating` | Range (ריק כברירת מחדל) |
| קובץ מצורף | `post_file` | File (ריק כברירת מחדל) |

**בנוסף:**
- כותרת → `post_title`
- תיאור מלא → `post_content`
- תמונה ראשית → `featured_media`
- תגיות → `tags`
- כיתה → taxonomy `classes`
- תחום דעת → taxonomy `subjects`

## 🔧 פתרון בעיות

### "המונח 'X' לא קיים" או רשימות ריקות

שגיאה זו מתרחשת כמעט תמיד בגלל בעיה בתקשורת בין תוסף הכרום לבין ה-REST API של וורדפרס. התוסף לא מצליח לקבל את רשימת הכיתות או תחומי הדעת מהאתר.

**הסיבה:** הטקסונומיות המותאמות אישית (`class`, `subject`) אינן "חשופות" כראוי ל-REST API.

**הפתרון (חובה):**
ודא שבקוד ה-PHP שבו רשמת את הטקסונומיות (למשל, בקובץ `homer-patuach-grid.php`), ההגדרות (`$args`) כוללות את שתי השורות הבאות עבור **כל** טקסונומיה:

```php
'show_in_rest' => true,      // הופך את הטקסונומיה לזמינה ב-API
'rest_base'    => 'classes',  // מגדיר כתובת ייחודית (וברבים!)
```

לדוגמה, עבור הטקסונומיה `class`:
```php
$class_args = [
    // ... הגדרות אחרות ...
    'show_in_rest' => true,
    'rest_base'    => 'classes', // שימו לב לריבוי
    'rewrite'      => [ 'slug' => 'class' ],
];
register_taxonomy( 'class', [ 'post' ], $class_args );
```
וכך גם עבור `subject`, עם `rest_base` של `subjects`.

#### בדיקה מהירה:
כדי לוודא שההגדרות תקינות, היכנס לאתר הוורדפרס שלך ובדוק את הכתובות הבאות בדפדפן:
- `https://your-site.co.il/wp-json/wp/v2/classes`
- `https://your-site.co.il/wp-json/wp/v2/subjects`

**תוצאה תקינה:** רשימה של כל המונחים בפורמט JSON.
**תוצאה לא תקינה:** `[]` (מערך ריק) או הודעת שגיאה. אם זו התוצאה, הבעיה היא בקוד ה-PHP בצד השרת.

---

### "נראה שלא התחברת לאתר"
- **פתרון:** התחבר לאתר openstuff.co.il דרך Google Sign-In
- ודא ש-JWT מופעל בצד השרת (ראה הוראות התקנה)

### "פג תוקף ההתחברות"
- **פתרון:** רענן את האתר (F5) - JWT יתעדכן אוטומטית
- אם זה לא עוזר, התנתק והתחבר מחדש

### "שגיאה בהעלאת תמונה"
- ודא שגודל התמונה < 5MB
- בדוק הרשאות העלאה בוורדפרס
- בדוק ש-JWT תקף

### "שגיאה ביצירת פוסט"
- בדוק הרשאות משתמש בוורדפרס
- ודא שהטקסונומיות (`classes`, `subjects`) קיימות
- בדוק logs של WordPress (wp-content/debug.log)

### התוסף לא מזהה פלטפורמה
- הפלטפורמה מזוהה לפי URL
- אם לא מופיע, תוכל להקליד ידנית
- לתמיכה בפלטפורמה נוספת, ערוך את `PLATFORMS` ב-`popup.js`

## 🛠️ פיתוח והתאמה אישית

### מבנה הקוד

```
OpenStuffPlugin/
├── manifest.json       # הגדרות התוסף
├── popup.html          # ממשק המשתמש
├── popup.js            # לוגיקה עיקרית
├── background.js       # Service Worker
├── content.js          # Overlay לצילום מסך
├── styles.css          # עיצוב RTL
├── assets/             # אייקונים
└── README.md           # תיעוד
```

### התאמת פלטפורמות

ערוך את `popup.js`, מצא את `PLATFORMS`:

```javascript
const PLATFORMS = {
    'youtube.com': 'YouTube',
    'example.com': 'Example Site',  // הוסף כאן
    // ...
};
```

### התאמת רשימת כיתות/תחומים

ערוך את `popup.js`:

```javascript
const CLASSES = ['א','ב','ג',...];  // עדכן כאן
const SUBJECTS = ['מתמטיקה',...];   // עדכן כאן
```

וגם את `popup.html` בתוך ה-`<select>` tags.

### שינוי צבעים

ערוך את `styles.css`:

```css
/* צבעים מהאתר */
--primary-blue: #4A90E2;
--accent-orange: #FF8C69;
--success-green: #7ec977;
```

## 📊 פרטים טכניים

### טכנולוגיות
- **Manifest V3** (Chrome Extensions API החדש)
- **Vanilla JavaScript** (ללא ספריות חיצוניות)
- **WordPress REST API v2**
- **JWT Authentication**
- **Chrome Storage API** (sync + local)

### הרשאות נדרשות
- `activeTab` - צילום מסך של הכרטיסייה הפעילה
- `cookies` - קריאת JWT מ-cookie
- `storage` - שמירת קבוצות ומונה
- `scripting` - הזרקת content script לצילום מסך

### מגבלות
- תמונות: 5MB מקסימום (מגבלת Chrome Storage)
- קבוצות לימוד: 10 מקסימום
- פוסטים פרטיים: 10 במקביל
- צילום מסך: רק מהכרטיסייה הפעילה

### תאימות
- ✅ Chrome 88+
- ✅ Edge 88+ (Chromium)
- ✅ WordPress 5.6+
- ✅ ACF Free/Pro (כל גרסה)

## 🔐 אבטחה

- ✅ JWT tokens בלבד (לא סיסמאות)
- ✅ HTTPS required
- ✅ Validation של כל קלט משתמש
- ✅ Escape של HTML
- ✅ בדיקת הרשאות בכל request
- ✅ SameSite=None לתמיכה ב-cross-site cookies

## 📝 רישיון

© 2025 חומר פתוח. כל הזכויות שמורות.

התוסף מיועד לשימוש פנימי של פלטפורמת "חומר פתוח" בלבד.

## 📧 תמיכה

שאלות? בעיות? רעיונות?
צור קשר דרך האתר: [openstuff.co.il](https://openstuff.co.il)

---

**גרסה:** 1.0.0  
**עדכון אחרון:** אוקטובר 2025

</div>

