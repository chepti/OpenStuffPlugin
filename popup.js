// ===== קבועים =====
const SITE_URL = 'https://openstuff.co.il';
const API_BASE = `${SITE_URL}/wp-json/wp/v2`;
const MAX_DRAFTS = 10;
const MAX_GROUPS = 10;
const MIN_DESCRIPTION_LENGTH = 40;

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
        // ניקוי התג בעת פתיחת החלון
        await chrome.action.setBadgeText({ text: '' });

        // Populate checkboxes before other actions
        initializeMultiselects();

        // --- סדר פעולות משופר ---
        // 1. קבלת מידע על הכרטיסייה הנוכחית
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        currentTab = tab;
        
        // 2. מילוי שדות ממידע הכרטיסייה הנוכחית (כברירת מחדל)
        document.getElementById('sourceUrlInput').value = tab.url;
        const platform = detectPlatform(tab.url);
        document.getElementById('platformInput').value = platform;

        // 3. טעינת מצב שמור (שיכול לדרוס את ברירת המחדל עם מידע מהצילום)
        await loadSavedState();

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
        
        // עדכון ממשק לפי הרשאות משתמש
        updateUiForUserRole();
        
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
 * יצירת תיבות סימון עבור כיתות ותחומי דעת
 */
function initializeMultiselects() {
    setupMultiselect('classMultiselect', CLASSES, 'בחר כיתות...');
    setupMultiselect('subjectMultiselect', SUBJECTS, 'בחר תחומי דעת...');
}

function setupMultiselect(containerId, options, placeholder) {
    const container = document.getElementById(containerId);
    const selectBox = container.querySelector('.select-box');
    const selectText = container.querySelector('.select-text');
    const optionsContainer = container.querySelector('.dropdown-options');

    // Populate options
    options.forEach(optionValue => {
        const label = document.createElement('label');
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = optionValue;
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(` ${optionValue}`));
        optionsContainer.appendChild(label);
    });

    // Update display text
    const updateSelectText = () => {
        const selectedOptions = Array.from(optionsContainer.querySelectorAll('input:checked'))
            .map(cb => cb.value);
        
        if (selectedOptions.length === 0) {
            selectText.textContent = placeholder;
            selectText.classList.add('placeholder');
        } else if (selectedOptions.length > 2) {
            selectText.textContent = `${selectedOptions.length} פריטים נבחרו`;
            selectText.classList.remove('placeholder');
        } else {
            selectText.textContent = selectedOptions.join(', ');
            selectText.classList.remove('placeholder');
        }
    };

    // Event listener for opening/closing
    selectBox.addEventListener('click', (e) => {
        e.stopPropagation();
        container.classList.toggle('open');
    });

    // Event listener for changes
    optionsContainer.addEventListener('change', updateSelectText);
    
    // Close when clicking outside
    document.addEventListener('click', (e) => {
        if (!container.contains(e.target)) {
            container.classList.remove('open');
        }
    });

    updateSelectText(); // Initial text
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
    
    const container = document.getElementById('groupChipsContainer');
    container.innerHTML = ''; // ניקוי קבוצות קיימות

    if (savedGroups.length > 0) {
        savedGroups.sort((a, b) => b.lastUsed - a.lastUsed);
        
        savedGroups.forEach(group => {
            const chip = document.createElement('div');
            chip.className = 'chip';
            chip.dataset.groupId = group.id;
            
            const groupName = document.createElement('span');
            groupName.textContent = `${group.className} - ${group.subjectName}`;
            
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'chip-delete';
            deleteBtn.innerHTML = '&times;';
            deleteBtn.title = 'מחק קבוצה';
            
            chip.appendChild(deleteBtn);
            chip.appendChild(groupName);
            container.appendChild(chip);
        });

        // בחירת הקבוצה הראשונה (האחרונה שהייתה בשימוש) כברירת מחדל
        const firstChip = container.querySelector('.chip');
        if (firstChip) {
            selectGroupChip(firstChip);
        }
        
        document.getElementById('savedGroupsContainer').style.display = 'block';
        document.getElementById('newGroupContainer').style.display = 'none';
    } else {
        document.getElementById('savedGroupsContainer').style.display = 'none';
        document.getElementById('newGroupContainer').style.display = 'block';
    }
}

/**
 *  מטפל בלחיצה על צ'יפ (כולל כפתור מחיקה)
 */
function handleChipClick(e) {
    const chip = e.target.closest('.chip');
    if (!chip) return;

    // בדיקה אם לחצו על כפתור המחיקה
    if (e.target.classList.contains('chip-delete')) {
        e.stopPropagation(); // מניעת בחירת הצ'יפ בעת מחיקה
        deleteGroup(chip.dataset.groupId);
    } else {
        selectGroupChip(chip);
    }
}

/**
 * בחירת צ'יפ של קבוצה
 */
function selectGroupChip(chipToSelect) {
    // הסרת 'active' מכל הצ'יפים
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    
    // הוספת 'active' לצ'יפ הנבחר
    chipToSelect.classList.add('active');
    
    // מילוי שדות הטופס
    const groupId = chipToSelect.dataset.groupId;
    const group = savedGroups.find(g => g.id === groupId);
    if (group) {
        // איפוס כל תיבות הסימון
        document.querySelectorAll('#classDropdownOptions input, #subjectDropdownOptions input').forEach(cb => cb.checked = false);
        
        // סימון התיבות לפי הקבוצה
        if (group.classSlugs) {
            group.classSlugs.forEach(slug => {
                const checkbox = document.querySelector(`#classDropdownOptions input[value="${slug}"]`);
                if (checkbox) checkbox.checked = true;
            });
        }
        if (group.subjectSlugs) {
            group.subjectSlugs.forEach(slug => {
                const checkbox = document.querySelector(`#subjectDropdownOptions input[value="${slug}"]`);
                if (checkbox) checkbox.checked = true;
            });
        }
        
        // עדכון תצוגת ה-multiselects
        document.querySelectorAll('.multiselect').forEach(ms => {
            ms.querySelector('.select-box').dispatchEvent(new Event('change', { bubbles: true }));
             if (ms.updateSelectText) {
                ms.updateSelectText();
            }
        });
        
        // עדכון תצוגת ה-multiselects - קריאה ישירה לפונקציה המעדכנת
        updateMultiselectDisplay('classMultiselect');
        updateMultiselectDisplay('subjectMultiselect');
    }
}

function updateMultiselectDisplay(containerId) {
    const container = document.getElementById(containerId);
    const selectText = container.querySelector('.select-text');
    const optionsContainer = container.querySelector('.dropdown-options');
    const placeholder = (containerId === 'classMultiselect') ? 'בחר כיתות...' : 'בחר תחומי דעת...';

    const selectedOptions = Array.from(optionsContainer.querySelectorAll('input:checked'))
        .map(cb => cb.value);
    
    if (selectedOptions.length === 0) {
        selectText.textContent = placeholder;
        selectText.classList.add('placeholder');
    } else if (selectedOptions.length > 2) {
        selectText.textContent = `${selectedOptions.length} פריטים נבחרו`;
        selectText.classList.remove('placeholder');
    } else {
        selectText.textContent = selectedOptions.join(', ');
        selectText.classList.remove('placeholder');
    }
}

/**
 * מחיקת קבוצה
 */
async function deleteGroup(groupId) {
    // סינון הקבוצה מהמערך
    savedGroups = savedGroups.filter(g => g.id !== groupId);
    
    // שמירה ב-storage
    await chrome.storage.sync.set({ learningGroups: savedGroups });
    
    // טעינה מחדש של הממשק
    await loadSavedGroups();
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
    const manageLink = document.getElementById('manageDraftsLink');
    
    countSpan.textContent = Math.max(0, remaining);
    
    // הגדרת הקישור לניהול טיוטות
    if (currentUser && currentUser.id) {
        const draftsUserUrl = `${SITE_URL}/friends/${currentUser.id}/my-posts/`;
        manageLink.href = draftsUserUrl;
    } else {
        // Fallback to old admin URL if user object is not available
        manageLink.href = `${SITE_URL}/wp-admin/edit.php?post_status=draft&post_type=post`;
    }
    manageLink.target = '_blank';
    
    // הצגת הקישור באופן קבוע
    manageLink.style.display = 'block';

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
    // בחירת קבוצה שמורה - הוחלף בלחיצה על צ'יפים
    document.getElementById('groupChipsContainer').addEventListener('click', handleChipClick);
    
    // הוספת קבוצה חדשה
    document.getElementById('addNewGroupBtn').addEventListener('click', showNewGroupForm);
    
    // מונה תווים בתיאור
    document.getElementById('descriptionInput').addEventListener('input', updateCharCounter);
    
    // כפתורי תמונה
    document.getElementById('prepareCaptureBtn').addEventListener('click', prepareForCapture);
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
// פונקציה זו הוחלפה ב-handleChipClick ו-selectGroupChip
/*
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
*/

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
 * הכנה לצילום מסך - שמירת מצב וסגירת החלון
 */
async function prepareForCapture() {
    try {
        // 1. שמירת נתוני הטופס
        const formData = collectFormData(true); // true = מצב שמירה זמנית
        await chrome.storage.local.set({ savedFormData: formData });

        // 2. שליחת הודעה ל-background script להתחיל צילום
        chrome.runtime.sendMessage({
            action: 'initiateCapture',
            tabId: currentTab.id
        });

        // 3. סגירת החלון הקופץ
        window.close();

    } catch (error) {
        console.error('שגיאה בהכנה לצילום:', error);
        showStatus('שגיאה בהכנה לצילום. נסה שוב.', 'error');
    }
}

/**
 * צילום מסך עם בחירת איזור - מופעל כעת מ-background
 */
// הפונקציה captureScreenArea הוסרה מכאן ותנוהל על ידי background.js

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
    
    // בדיקת בחירת קבוצה (לפחות אחת מכל סוג)
    const selectedClasses = Array.from(document.querySelectorAll('#classDropdownOptions input:checked')).map(cb => cb.value);
    const selectedSubjects = Array.from(document.querySelectorAll('#subjectDropdownOptions input:checked')).map(cb => cb.value);
    
    if (selectedClasses.length === 0 || selectedSubjects.length === 0) {
        showStatus('יש לבחור לפחות כיתה אחת ותחום דעת אחד', 'error');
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
            await syncDraftCount(); // סנכרון מחדש עם השרת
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
function collectFormData(isTemporarySave = false) {
    const activeChip = document.querySelector('.chip.active');
    const savedGroupId = activeChip ? activeChip.dataset.groupId : null;
    
    // איסוף ערכים מתיבות הסימון
    const classValues = Array.from(document.querySelectorAll('#classDropdownOptions input:checked')).map(cb => cb.value);
    const subjectValues = Array.from(document.querySelectorAll('#subjectDropdownOptions input:checked')).map(cb => cb.value);

    return {
        title: document.getElementById('titleInput').value.trim(),
        description: document.getElementById('descriptionInput').value.trim(),
        tags: document.getElementById('tagsInput').value.trim(),
        sourceUrl: document.getElementById('sourceUrlInput').value.trim(),
        platform: document.getElementById('platformInput').value.trim(),
        credits: document.getElementById('creditsInput').value.trim(),
        classValues, // מערך של כיתות
        subjectValues, // מערך של תחומי דעת
        saveAsGroup: document.getElementById('saveAsGroupCheckbox').checked,
        savedGroupId: isTemporarySave ? savedGroupId : undefined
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
        // קביעת סטטוס הפוסט הסופי לפי הרשאות
        let finalStatus = status;
        if (status === 'publish') {
            const userRoles = currentUser.roles || [];
            // אם למשתמש אין הרשאת עורך או מנהל, שנה ל'ממתין'
            if (!userRoles.includes('administrator') && !userRoles.includes('editor')) {
                finalStatus = 'pending';
            }
        }
        
        // המרת תגיות למערך
        const tagsArray = formData.tags 
            ? formData.tags.split(',').map(t => t.trim()).filter(t => t)
            : [];
        
        // חיפוש קיים/יצירת term IDs עם ה-slugs הנכונים (יחיד)
        const classTermIds = await Promise.all(
            formData.classValues.map(name => getOrCreateTerm('classes', name))
        );
        const subjectTermIds = await Promise.all(
            formData.subjectValues.map(name => getOrCreateTerm('subjects', name))
        );
        
        // בניית אובייקט הפוסט עם ה-slugs הנכונים (יחיד)
        const postData = {
            title: formData.title,
            content: formData.description,
            status: finalStatus,
            categories: [5], // ID for "פעילות" category
            classes: classTermIds,
            subjects: subjectTermIds,
            acf: {
                post_intro: formData.description.substring(0, 200),
                post_link: formData.sourceUrl,
                post_platform: formData.platform,
                post_credit: formData.credits,
                post_rating: null,
                post_file: null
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
            console.error('ACF Error details:', JSON.stringify(errorData, null, 2));
            throw new Error(errorData.message || 'שגיאה ביצירת פוסט. בדוק את ה-console לפרטים.');
        }
        
        const post = await response.json();
        return post.id;
        
    } catch (error) {
        console.error('שגיאה ביצירת פוסט:', error);
        throw error;
    }
}

/**
 * קבלת או יצירת term (לטקסונומיות) - שימוש בשליפת רשימה מלאה (הכי אמין)
 */
async function getOrCreateTerm(taxonomy, name) {
    try {
        // שלב 1: אחזר את כל המונחים מהטקסונומיה - הסרת context=edit לטובת תאימות רחבה יותר
        const allTermsResponse = await fetch(
            `${API_BASE}/${taxonomy}?per_page=100`, 
            { headers: { 'Authorization': `Bearer ${authToken}` } }
        );

        if (allTermsResponse.ok) {
            const allTerms = await allTermsResponse.json();
            const exactMatch = allTerms.find(term => term.name === name);
            if (exactMatch) {
                return exactMatch.id; // נמצאה התאמה מדויקת
            }
        } else {
            // אם לא ניתן לקבל את רשימת המונחים, זו שגיאה חמורה
            throw new Error(`שגיאה בקבלת רשימת המונחים עבור '${taxonomy}'`);
        }

        // שלב 2: אם לא נמצאה התאמה, בדוק הרשאות לפני ניסיון יצירה
        const userRoles = currentUser.roles || [];
        if (!userRoles.includes('administrator') && !userRoles.includes('editor')) {
            throw new Error(`המונח "${name}" לא קיים. אנא פנה למנהל האתר ליצירתו.`);
        }

        // שלב 3: רק אם יש הרשאה, נסה ליצור מונח חדש
        const createResponse = await fetch(`${API_BASE}/${taxonomy}`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${authToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name })
        });
        
        if (!createResponse.ok) {
            const errorData = await createResponse.json();
            console.error(`Error creating term in ${taxonomy}`, errorData);
            throw new Error(`שגיאה ביצירת המונח "${name}"`);
        }
        
        const newTerm = await createResponse.json();
        return newTerm.id;
        
    } catch (error) {
        console.error(`שגיאה בקבלת/יצירת מונח בטקסונומיה '${taxonomy}':`, error);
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
        if (!formData.saveAsGroup && !savedGroups.find(g => g.id === `group_${formData.classValues.join('_')}_${formData.subjectValues.join('_')}`)) {
             return; // Don't create a new group if checkbox isn't checked
        }
        
        const classNames = formData.classValues;
        const subjectNames = formData.subjectValues;
        
        // יצירת ID ייחודי המבוסס על צירוף הערכים
        const groupId = `group_${classNames.join('_')}_${subjectNames.join('_')}`.replace(/[^a-zA-Z0-9א-ת_]/g, '_');
        
        let group = savedGroups.find(g => g.id === groupId);
        
        if (group) {
            group.lastUsed = Date.now();
            group.useCount++;
        } else {
            group = {
                id: groupId,
                className: classNames.join(', '), // הצגת השמות מופרדים בפסיק
                subjectName: subjectNames.join(', '),
                classSlugs: classNames, // שמירת המערך המלא
                subjectSlugs: subjectNames,
                lastUsed: Date.now(),
                useCount: 1
            };
            savedGroups.unshift(group);
        }
        
        // הגבלה ל-10 קבוצות ושמירה
        savedGroups.sort((a, b) => b.lastUsed - a.lastUsed);
        if (savedGroups.length > MAX_GROUPS) {
            savedGroups = savedGroups.slice(0, MAX_GROUPS);
        }
        
        await chrome.storage.sync.set({ learningGroups: savedGroups });
        
    } catch (error) {
        console.error('שגיאה בעדכון קבוצת לימוד:', error);
    }
}

/**
 * איפוס הטופס
 */
function resetForm() {
    document.getElementById('mainForm').reset();
    // איפוס מפורש של תיבות סימון
    document.querySelectorAll('#classDropdownOptions input, #subjectDropdownOptions input').forEach(cb => cb.checked = false);
    removeImage();
    hideStatus();
    updateCharCounter();
    loadSavedGroups();
    
    // איפוס תצוגת ה-multiselects
    updateMultiselectDisplay('classMultiselect');
    updateMultiselectDisplay('subjectMultiselect');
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

// ===== פונקציות חדשות לניהול מצב =====

/**
 * עדכון ממשק המשתמש בהתבסס על הרשאות המשתמש
 */
function updateUiForUserRole() {
    const publishBtn = document.getElementById('publishBtn');
    const publishBtnText = publishBtn.querySelector('.btn-text');
    const userRoles = currentUser.roles || [];

    if (!userRoles.includes('administrator') && !userRoles.includes('editor')) {
        publishBtnText.textContent = 'שלח לאישור';
        publishBtn.title = 'הפוסט יישלח לבדיקה של מנהל לפני הפרסום';
    }
}

/**
 * טעינת מצב שמור (טופס ותמונה) מה-storage
 */
async function loadSavedState() {
    try {
        const result = await chrome.storage.local.get(['savedFormData', 'capturedImage']);
        
        if (result.savedFormData) {
            populateForm(result.savedFormData);
        }

        if (result.capturedImage) {
            selectedImage = result.capturedImage;
            showImagePreview(result.capturedImage);
        }

        // ניקוי ה-storage לאחר הטעינה
        if (result.savedFormData || result.capturedImage) {
            await chrome.storage.local.remove(['savedFormData', 'capturedImage']);
        }
    } catch (error) {
        console.error('שגיאה בטעינת מצב שמור:', error);
    }
}

/**
 * מילוי הטופס עם נתונים שמורים
 */
function populateForm(data) {
    document.getElementById('titleInput').value = data.title || '';
    document.getElementById('descriptionInput').value = data.description || '';
    document.getElementById('tagsInput').value = data.tags || '';
    
    // שחזור מידע שהיה בזמן הצילום
    if (data.sourceUrl) {
        document.getElementById('sourceUrlInput').value = data.sourceUrl;
    }
    if (data.platform) {
        document.getElementById('platformInput').value = data.platform;
    }
    
    document.getElementById('creditsInput').value = data.credits || '';
    document.getElementById('saveAsGroupCheckbox').checked = data.saveAsGroup || false;
    
    // שחזור מצב בחירת הקבוצה
    if (data.savedGroupId) {
        // Find the chip that matches the savedGroupId and select it
        const groupChips = document.querySelectorAll('.chip');
        groupChips.forEach(chip => {
            if (chip.dataset.groupId === data.savedGroupId) {
                selectGroupChip(chip);
            }
        });
    } else {
        document.getElementById('savedGroupsContainer').style.display = 'none';
        document.getElementById('newGroupContainer').style.display = 'block';
        // שחזור מצב תיבות הסימון
        if (data.classValues) {
            data.classValues.forEach(slug => {
                const checkbox = document.querySelector(`#classDropdownOptions input[value="${slug}"]`);
                if (checkbox) checkbox.checked = true;
            });
        }
        if (data.subjectValues) {
            data.subjectValues.forEach(slug => {
                const checkbox = document.querySelector(`#subjectDropdownOptions input[value="${slug}"]`);
                if (checkbox) checkbox.checked = true;
            });
        }
        
        // עדכון תצוגת ה-multiselects
        updateMultiselectDisplay('classMultiselect');
        updateMultiselectDisplay('subjectMultiselect');
    }

    // הפעלת מונה תווים
    updateCharCounter();
}


