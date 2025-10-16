// ===== קבועים =====
const SITE_URL = 'https://openstuff.co.il';
const API_BASE = `${SITE_URL}/wp-json/wp/v2`;
const MAX_DRAFTS = 10;
const MAX_GROUPS = 10;
const MIN_DESCRIPTION_LENGTH = 120;

// רשימת כיתות
const CLASSES = ['א','ב','ג','ד','ה','ו','ז','ח','ט','י','יא','יב','מורים','גנים'];

// רשימת תחומי דעת
const SUBJECTS = [
    'אמנות  תקשורת',
    'אנגלית',
    'היסטוריה',
    'כישורי חיים',
    'מדע וטכנולוגיה',
    'מדעי המחשב',
    'פיזיקה',
    'ביולוגיה',
    'כימיה',
    'מולדת',
    'חברה ואזרחות',
    'מתמטיקה',
    'שפה',
    'ספרות',
    'לשון',
    'תנ"ך',
    'משנה',
    'תרבות יהודית ישראלית',
    'כללי',
    'מעגל השנה',
    'אחר'
];

// מיפוי פלטפורמות
const PLATFORMS = {
    'youtube.com': 'YouTube',
    'youtu.be': 'YouTube',
    'drive.google.com': 'Google Drive',
    'docs.google.com': 'Google Docs',
    'wordwall.net': 'Wordwall',
    'kahoot.com': 'Kahoot',
    'quizizz.com': 'Quizizz',
    'canva.com': 'Canva',
    'genial.ly': 'Genially',
    'padlet.com': 'Padlet'
};

// ===== משתנים גלובליים =====
let currentUser = null;
let authToken = null;
let currentTab = null;
let selectedImage = null;
let savedGroups = [];
let draftCount = 0;

// ===== אתחול =====
document.addEventListener('DOMContentLoaded', initPopup);

/**
 * אתחול התוסף - טעינת נתונים ראשונית
 */
async function initPopup() {
    try {
        // קבלת הכרטיסייה הנוכחית
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab;
        
        // מילוי URL המקור
        document.getElementById('sourceUrlInput').value = tab.url;
        
        // זיהוי פלטפורמה
        const platform = detectPlatform(tab.url);
        document.getElementById('platformInput').value = platform;
        
        // בדיקת אימות
        await checkAuthentication();
        
        // טעינת קבוצות שמורות
        await loadSavedGroups();
        
        // טעינת מונה drafts
        await syncDraftCount();
        
        // הצגת הטופס
        document.getElementById('mainForm').style.display = 'block';
        
        // הוספת event listeners
        attachEventListeners();
        
    } catch (error) {
        console.error('שגיאה באתחול:', error);
        showError(error.message || 'שגיאה באתחול התוסף');
    }
}

/**
 * בדיקת אימות משתמש - קריאת JWT מ-cookie
 */
async function checkAuthentication() {
    try {
        // קריאת cookie של JWT
        const cookie = await chrome.cookies.get({
            url: SITE_URL,
            name: 'wp_jwt_token'
        });
        
        if (!cookie || !cookie.value) {
            throw new Error('NOT_LOGGED_IN');
        }
        
        authToken = cookie.value;
        
        // קריאה למידע על המשתמש
        const response = await fetch(`${API_BASE}/users/me`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });
        
        if (!response.ok) {
            if (response.status === 401 || response.status === 403) {
                throw new Error('TOKEN_EXPIRED');
            }
            throw new Error('AUTH_FAILED');
        }
        
        currentUser = await response.json();
        
        // עדכון סטטוס בממשק
        document.getElementById('statusText').textContent = `מחובר כ-${currentUser.name}`;
        
    } catch (error) {
        handleAuthError(error);
    }
}

/**
 * טיפול בשגיאות אימות
 */
function handleAuthError(error) {
    const errorMessageDiv = document.getElementById('errorMessage');
    const errorText = document.getElementById('errorText');
    const openSiteBtn = document.getElementById('openSiteBtn');
    
    let message = '';
    
    if (error.message === 'NOT_LOGGED_IN') {
        message = 'נראה שלא התחברת לאתר. לחץ על הכפתור להתחברות.';
        openSiteBtn.style.display = 'inline-block';
        openSiteBtn.onclick = () => chrome.tabs.create({ url: SITE_URL });
    } else if (error.message === 'TOKEN_EXPIRED') {
        message = 'פג תוקף ההתחברות. אנא רענן את האתר והתחבר מחדש.';
        openSiteBtn.style.display = 'inline-block';
        openSiteBtn.textContent = 'פתח את האתר';
        openSiteBtn.onclick = () => chrome.tabs.create({ url: SITE_URL });
    } else {
        message = 'שגיאה בחיבור לאתר. נסה שוב מאוחר יותר.';
    }
    
    errorText.textContent = message;
    errorMessageDiv.style.display = 'block';
    document.getElementById('mainForm').style.display = 'none';
    
    throw error;
}

/**
 * זיהוי פלטפורמה לפי URL
 */
function detectPlatform(url) {
    for (const [domain, name] of Object.entries(PLATFORMS)) {
        if (url.includes(domain)) {
            return name;
        }
    }
    return 'אחר';
}

/**
 * טעינת קבוצות לימוד שמורות
 */
async function loadSavedGroups() {
    const result = await chrome.storage.sync.get(['learningGroups']);
    savedGroups = result.learningGroups || [];
    
    if (savedGroups.length > 0) {
        // מיון לפי שימוש אחרון
        savedGroups.sort((a, b) => b.lastUsed - a.lastUsed);
        
        // הצגת dropdown של קבוצות שמורות
        const select = document.getElementById('savedGroupSelect');
        select.innerHTML = '<option value="">בחר קבוצה שמורה...</option>';
        
        savedGroups.forEach(group => {
            const option = document.createElement('option');
            option.value = group.id;
            const lastUsedText = group.useCount > 1 ? ` (${group.useCount} פעמים)` : '';
            option.textContent = `${group.className} - ${group.subjectName}${lastUsedText}`;
            if (group.id === savedGroups[0].id) {
                option.textContent += ' ✓';
                option.selected = true;
            }
            select.appendChild(option);
        });
        
        document.getElementById('savedGroupsContainer').style.display = 'block';
        document.getElementById('newGroupContainer').style.display = 'none';
    } else {
        document.getElementById('savedGroupsContainer').style.display = 'none';
        document.getElementById('newGroupContainer').style.display = 'block';
    }
}

/**
 * סנכרון מונה פוסטים פרטיים מהשרת
 */
async function syncDraftCount() {
    try {
        const response = await fetch(
            `${API_BASE}/posts?author=${currentUser.id}&status=draft&per_page=1`,
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            }
        );
        
        if (response.ok) {
            const total = response.headers.get('X-WP-Total');
            draftCount = parseInt(total) || 0;
            
            // שמירה ב-storage מקומי
            await chrome.storage.local.set({ draftCount });
            
            updateDraftCounter();
        }
    } catch (error) {
        console.error('שגיאה בסנכרון מונה drafts:', error);
        // טעינה מה-storage המקומי
        const result = await chrome.storage.local.get(['draftCount']);
        draftCount = result.draftCount || 0;
        updateDraftCounter();
    }
}

/**
 * עדכון תצוגת המונה בממשק
 */
function updateDraftCounter() {
    const remaining = MAX_DRAFTS - draftCount;
    const counterDiv = document.getElementById('draftCounter');
    const countSpan = document.getElementById('draftCount');
    const draftBtn = document.getElementById('saveDraftBtn');
    
    countSpan.textContent = remaining;
    
    if (remaining <= 0) {
        counterDiv.classList.add('limit');
        draftBtn.disabled = true;
        draftBtn.title = 'הגעת למגבלת 10 פוסטים פרטיים. פרסם כמה מהם כדי להמשיך ✨';
    } else if (remaining <= 3) {
        counterDiv.classList.add('warning');
        counterDiv.classList.remove('limit');
        draftBtn.disabled = false;
    } else {
        counterDiv.classList.remove('warning', 'limit');
        draftBtn.disabled = false;
    }
}

/**
 * הוספת event listeners לאלמנטים
 */
function attachEventListeners() {
    // בחירת קבוצה שמורה
    document.getElementById('savedGroupSelect').addEventListener('change', onSavedGroupChange);
    
    // הוספת קבוצה חדשה
    document.getElementById('addNewGroupBtn').addEventListener('click', showNewGroupForm);
    
    // מונה תווים בתיאור
    document.getElementById('descriptionInput').addEventListener('input', updateCharCounter);
    
    // כפתורי תמונה
    document.getElementById('captureScreenBtn').addEventListener('click', captureScreenArea);
    document.getElementById('uploadFileBtn').addEventListener('click', () => {
        document.getElementById('fileInput').click();
    });
    document.getElementById('fileInput').addEventListener('change', handleFileUpload);
    document.getElementById('removeImageBtn').addEventListener('click', removeImage);
    
    // כפתורי שמירה
    document.getElementById('saveDraftBtn').addEventListener('click', () => savePost('draft'));
    document.getElementById('publishBtn').addEventListener('click', () => savePost('publish'));
}

/**
 * בחירת קבוצה שמורה
 */
function onSavedGroupChange(e) {
    const groupId = e.target.value;
    if (groupId) {
        const group = savedGroups.find(g => g.id === groupId);
        if (group) {
            // עדכון השדות (למקרה שהמשתמש עבר למצב ידני)
            document.getElementById('classSelect').value = group.classSlug;
            document.getElementById('subjectSelect').value = group.subjectSlug;
        }
    }
}

/**
 * הצגת טופס קבוצה חדשה
 */
function showNewGroupForm() {
    document.getElementById('savedGroupsContainer').style.display = 'none';
    document.getElementById('newGroupContainer').style.display = 'block';
}

/**
 * עדכון מונה תווים בתיאור
 */
function updateCharCounter() {
    const textarea = document.getElementById('descriptionInput');
    const counter = document.querySelector('.char-counter');
    const charCount = document.getElementById('charCount');
    
    const length = textarea.value.length;
    charCount.textContent = length;
    
    if (length >= MIN_DESCRIPTION_LENGTH) {
        counter.classList.add('success');
        counter.classList.remove('warning');
    } else if (length > MIN_DESCRIPTION_LENGTH * 0.7) {
        counter.classList.add('warning');
        counter.classList.remove('success');
    } else {
        counter.classList.remove('warning', 'success');
    }
}

/**
 * צילום מסך עם בחירת איזור
 */
async function captureScreenArea() {
    try {
        showStatus('מוכן לצילום - בחר איזור במסך...', 'loading');
        
        // שליחת בקשה ל-background script
        const response = await chrome.runtime.sendMessage({
            action: 'captureArea',
            tabId: currentTab.id
        });
        
        if (response.success) {
            selectedImage = response.dataUrl;
            showImagePreview(response.dataUrl);
            hideStatus();
        } else {
            throw new Error(response.error || 'שגיאה בצילום מסך');
        }
    } catch (error) {
        console.error('שגיאה בצילום מסך:', error);
        showStatus('שגיאה בצילום מסך: ' + error.message, 'error');
    }
}

/**
 * טיפול בהעלאת קובץ תמונה
 */
async function handleFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    // בדיקת סוג הקובץ
    if (!file.type.startsWith('image/')) {
        showStatus('יש להעלות קובץ תמונה בלבד', 'error');
        return;
    }
    
    // בדיקת גודל (5MB)
    if (file.size > 5 * 1024 * 1024) {
        showStatus('הקובץ גדול מדי. גודל מקסימלי: 5MB', 'error');
        return;
    }
    
    try {
        showStatus('מעלה תמונה...', 'loading');
        
        // קריאה כ-Data URL
        const reader = new FileReader();
        reader.onload = (event) => {
            selectedImage = event.target.result;
            showImagePreview(event.target.result);
            hideStatus();
        };
        reader.onerror = () => {
            showStatus('שגיאה בקריאת הקובץ', 'error');
        };
        reader.readAsDataURL(file);
        
    } catch (error) {
        console.error('שגיאה בהעלאת קובץ:', error);
        showStatus('שגיאה בהעלאת קובץ: ' + error.message, 'error');
    }
}

/**
 * הצגת תצוגה מקדימה של תמונה
 */
function showImagePreview(dataUrl) {
    const preview = document.getElementById('imagePreview');
    const img = document.getElementById('previewImg');
    
    img.src = dataUrl;
    preview.style.display = 'block';
}

/**
 * הסרת תמונה
 */
function removeImage() {
    selectedImage = null;
    document.getElementById('imagePreview').style.display = 'none';
    document.getElementById('previewImg').src = '';
    document.getElementById('fileInput').value = '';
}

/**
 * ולידציה של הטופס
 */
function validateForm() {
    let isValid = true;
    
    // כותרת
    const title = document.getElementById('titleInput').value.trim();
    if (!title) {
        showFieldError('titleError', 'יש למלא כותרת');
        isValid = false;
    } else {
        hideFieldError('titleError');
    }
    
    // תיאור
    const description = document.getElementById('descriptionInput').value.trim();
    if (!description) {
        showFieldError('descriptionError', 'יש למלא תיאור');
        isValid = false;
    } else if (description.length < MIN_DESCRIPTION_LENGTH) {
        showFieldError('descriptionError', `התיאור קצר מדי. נדרשים לפחות ${MIN_DESCRIPTION_LENGTH} תווים`);
        isValid = false;
    } else {
        hideFieldError('descriptionError');
    }
    
    // בדיקת בחירת קבוצה
    const savedGroupId = document.getElementById('savedGroupSelect').value;
    const classValue = document.getElementById('classSelect').value;
    const subjectValue = document.getElementById('subjectSelect').value;
    
    if (!savedGroupId && (!classValue || !subjectValue)) {
        showStatus('יש לבחור כיתה ותחום דעת', 'error');
        isValid = false;
    }
    
    return isValid;
}

/**
 * הצגת שגיאת שדה
 */
function showFieldError(errorId, message) {
    const errorDiv = document.getElementById(errorId);
    const inputId = errorId.replace('Error', 'Input');
    const input = document.getElementById(inputId);
    
    errorDiv.textContent = message;
    errorDiv.classList.add('show');
    if (input) {
        input.classList.add('error');
    }
}

/**
 * הסתרת שגיאת שדה
 */
function hideFieldError(errorId) {
    const errorDiv = document.getElementById(errorId);
    const inputId = errorId.replace('Error', 'Input');
    const input = document.getElementById(inputId);
    
    errorDiv.classList.remove('show');
    if (input) {
        input.classList.remove('error');
    }
}

/**
 * שמירת פוסט (draft או publish)
 */
async function savePost(status) {
    // ולידציה
    if (!validateForm()) {
        return;
    }
    
    // בדיקת מגבלת drafts
    if (status === 'draft' && draftCount >= MAX_DRAFTS) {
        showStatus('הגעת למגבלת 10 פוסטים פרטיים. פרסם כמה מהם תחילה', 'error');
        return;
    }
    
    try {
        showStatus('שומר פוסט...', 'loading');
        
        // איסוף נתונים מהטופס
        const formData = collectFormData();
        
        // העלאת תמונה (אם יש)
        let featuredMediaId = null;
        if (selectedImage) {
            showStatus('מעלה תמונה...', 'loading');
            featuredMediaId = await uploadImage(selectedImage);
        }
        
        // יצירת הפוסט
        showStatus('יוצר פוסט...', 'loading');
        const postId = await createPost(formData, status, featuredMediaId);
        
        // עדכון קבוצת לימוד
        await updateLearningGroup(formData);
        
        // עדכון מונה
        if (status === 'draft') {
            draftCount++;
            await chrome.storage.local.set({ draftCount });
            updateDraftCounter();
        }
        
        // הצגת הצלחה
        const editUrl = `${SITE_URL}/wp-admin/post.php?post=${postId}&action=edit`;
        showStatus(
            `הפוסט נשמר בהצלחה! <a href="${editUrl}" class="status-link" target="_blank">פתח לעריכה</a>`,
            'success'
        );
        
        // איפוס הטופס אחרי 3 שניות
        setTimeout(() => {
            resetForm();
        }, 3000);
        
    } catch (error) {
        console.error('שגיאה בשמירת פוסט:', error);
        showStatus('שגיאה בשמירה: ' + error.message, 'error');
    }
}

/**
 * איסוף נתונים מהטופס
 */
function collectFormData() {
    const savedGroupId = document.getElementById('savedGroupSelect').value;
    let classValue, subjectValue;
    
    if (savedGroupId) {
        const group = savedGroups.find(g => g.id === savedGroupId);
        classValue = group.classSlug;
        subjectValue = group.subjectSlug;
    } else {
        classValue = document.getElementById('classSelect').value;
        subjectValue = document.getElementById('subjectSelect').value;
    }
    
    return {
        title: document.getElementById('titleInput').value.trim(),
        description: document.getElementById('descriptionInput').value.trim(),
        tags: document.getElementById('tagsInput').value.trim(),
        sourceUrl: document.getElementById('sourceUrlInput').value.trim(),
        platform: document.getElementById('platformInput').value.trim(),
        credits: document.getElementById('creditsInput').value.trim(),
        classValue,
        subjectValue,
        saveAsGroup: document.getElementById('saveAsGroupCheckbox').checked
    };
}

/**
 * העלאת תמונה לוורדפרס
 */
async function uploadImage(dataUrl) {
    try {
        // המרת Data URL ל-Blob
        const blob = dataURLtoBlob(dataUrl);
        
        // יצירת FormData
        const formData = new FormData();
        formData.append('file', blob, 'screenshot.png');
        
        // העלאה
        const response = await fetch(`${API_BASE}/media`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`
            },
            body: formData
        });
        
        if (!response.ok) {
            throw new Error('שגיאה בהעלאת תמונה');
        }
        
        const media = await response.json();
        return media.id;
        
    } catch (error) {
        console.error('שגיאה בהעלאת תמונה:', error);
        throw error;
    }
}

/**
 * יצירת פוסט בוורדפרס
 */
async function createPost(formData, status, featuredMediaId) {
    try {
        // המרת תגיות למערך
        const tagsArray = formData.tags 
            ? formData.tags.split(',').map(t => t.trim()).filter(t => t)
            : [];
        
        // חיפוש/יצירת term IDs לכיתה ותחום דעת
        const classTermId = await getOrCreateTerm('classes', formData.classValue);
        const subjectTermId = await getOrCreateTerm('subjects', formData.subjectValue);
        
        // בניית אובייקט הפוסט
        const postData = {
            title: formData.title,
            content: formData.description,
            status: status,
            classes: [classTermId],
            subjects: [subjectTermId],
            acf: {
                post_intro: formData.description.substring(0, 200),
                post_link: formData.sourceUrl,
                post_platform: formData.platform,
                post_credit: formData.credits,
                post_rating: '',
                post_file: ''
            }
        };
        
        // הוספת תמונה ראשית
        if (featuredMediaId) {
            postData.featured_media = featuredMediaId;
        }
        
        // יצירת תגיות והוספה
        if (tagsArray.length > 0) {
            const tagIds = await createTags(tagsArray);
            postData.tags = tagIds;
        }
        
        // שליחת הפוסט
        const response = await fetch(`${API_BASE}/posts`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(postData)
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.message || 'שגיאה ביצירת פוסט');
        }
        
        const post = await response.json();
        return post.id;
        
    } catch (error) {
        console.error('שגיאה ביצירת פוסט:', error);
        throw error;
    }
}

/**
 * קבלת או יצירת term (לטקסונומיות)
 */
async function getOrCreateTerm(taxonomy, name) {
    try {
        // חיפוש קיים
        const searchResponse = await fetch(
            `${API_BASE}/${taxonomy}?search=${encodeURIComponent(name)}`,
            {
                headers: {
                    'Authorization': `Bearer ${authToken}`
                }
            }
        );
        
        if (searchResponse.ok) {
            const terms = await searchResponse.json();
            if (terms.length > 0) {
                return terms[0].id;
            }
        }
        
        // יצירת חדש
        const createResponse = await fetch(`${API_BASE}/${taxonomy}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name })
        });
        
        if (!createResponse.ok) {
            throw new Error(`שגיאה ביצירת ${taxonomy}`);
        }
        
        const newTerm = await createResponse.json();
        return newTerm.id;
        
    } catch (error) {
        console.error(`שגיאה ב-${taxonomy}:`, error);
        throw error;
    }
}

/**
 * יצירת תגיות
 */
async function createTags(tagNames) {
    const tagIds = [];
    
    for (const tagName of tagNames) {
        try {
            // חיפוש קיים
            const searchResponse = await fetch(
                `${API_BASE}/tags?search=${encodeURIComponent(tagName)}`,
                {
                    headers: {
                        'Authorization': `Bearer ${authToken}`
                    }
                }
            );
            
            if (searchResponse.ok) {
                const tags = await searchResponse.json();
                if (tags.length > 0) {
                    tagIds.push(tags[0].id);
                    continue;
                }
            }
            
            // יצירת חדש
            const createResponse = await fetch(`${API_BASE}/tags`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${authToken}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ name: tagName })
            });
            
            if (createResponse.ok) {
                const newTag = await createResponse.json();
                tagIds.push(newTag.id);
            }
        } catch (error) {
            console.error('שגיאה ביצירת תגית:', error);
        }
    }
    
    return tagIds;
}

/**
 * עדכון קבוצת לימוד (שמירה או עדכון)
 */
async function updateLearningGroup(formData) {
    try {
        const className = CLASSES.find(c => c === formData.classValue) || formData.classValue;
        const subjectName = SUBJECTS.find(s => s === formData.subjectValue) || formData.subjectValue;
        
        const groupId = `class_${formData.classValue}_${formData.subjectValue}`.replace(/[^a-zA-Z0-9א-ת_]/g, '_');
        
        // חיפוש קבוצה קיימת
        let group = savedGroups.find(g => g.id === groupId);
        
        if (group) {
            // עדכון קיים
            group.lastUsed = Date.now();
            group.useCount++;
        } else if (formData.saveAsGroup || savedGroups.length < MAX_GROUPS) {
            // יצירת חדש
            group = {
                id: groupId,
                className,
                subjectName,
                classSlug: formData.classValue,
                subjectSlug: formData.subjectValue,
                lastUsed: Date.now(),
                useCount: 1
            };
            
            savedGroups.unshift(group);
            
            // הגבלה ל-10 קבוצות
            if (savedGroups.length > MAX_GROUPS) {
                savedGroups = savedGroups.slice(0, MAX_GROUPS);
            }
        }
        
        // שמירה ב-storage
        await chrome.storage.sync.set({ learningGroups: savedGroups });
        
    } catch (error) {
        console.error('שגיאה בעדכון קבוצת לימוד:', error);
    }
}

/**
 * איפוס הטופס
 */
function resetForm() {
    document.getElementById('titleInput').value = '';
    document.getElementById('descriptionInput').value = '';
    document.getElementById('tagsInput').value = '';
    document.getElementById('creditsInput').value = '';
    document.getElementById('saveAsGroupCheckbox').checked = false;
    removeImage();
    hideStatus();
    updateCharCounter();
    loadSavedGroups();
}

/**
 * הצגת הודעת סטטוס
 */
function showStatus(message, type) {
    const statusArea = document.getElementById('statusArea');
    const statusMessage = document.getElementById('statusMessage');
    
    statusArea.className = 'status-area ' + type;
    statusMessage.innerHTML = message;
    statusArea.style.display = 'block';
    
    // גלילה להודעה
    statusArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

/**
 * הסתרת הודעת סטטוס
 */
function hideStatus() {
    const statusArea = document.getElementById('statusArea');
    statusArea.style.display = 'none';
}

/**
 * המרת Data URL ל-Blob
 */
function dataURLtoBlob(dataUrl) {
    const parts = dataUrl.split(',');
    const mime = parts[0].match(/:(.*?);/)[1];
    const bstr = atob(parts[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    
    return new Blob([u8arr], { type: mime });
}

/**
 * הצגת שגיאה כללית
 */
function showError(message) {
    const errorMessageDiv = document.getElementById('errorMessage');
    const errorText = document.getElementById('errorText');
    
    errorText.textContent = message;
    errorMessageDiv.style.display = 'block';
}

