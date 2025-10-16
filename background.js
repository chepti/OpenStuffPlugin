/**
 * Service Worker לתוסף חומר פתוח
 * מטפל בצילומי מסך והזרקת content scripts
 */

// האזנה להודעות מה-popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'captureArea') {
        handleCaptureArea(request.tabId)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // יאפשר תגובה אסינכרונית
    }
});

/**
 * טיפול בצילום איזור מסך
 */
async function handleCaptureArea(tabId) {
    try {
        // הזרקת content script לכרטיסייה
        await chrome.scripting.executeScript({
            target: { tabId },
            files: ['content.js']
        });
        
        // המתנה לבחירת איזור מהמשתמש
        const coordinates = await waitForAreaSelection(tabId);
        
        if (!coordinates) {
            throw new Error('לא נבחר איזור');
        }
        
        // צילום הכרטיסייה
        const dataUrl = await chrome.tabs.captureVisibleTab(null, {
            format: 'png'
        });
        
        // חיתוך התמונה לפי הקואורדינטות
        const croppedDataUrl = await cropImage(dataUrl, coordinates);
        
        return {
            success: true,
            dataUrl: croppedDataUrl
        };
        
    } catch (error) {
        console.error('שגיאה בצילום מסך:', error);
        throw error;
    }
}

/**
 * המתנה לבחירת איזור מהמשתמש
 */
function waitForAreaSelection(tabId) {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            reject(new Error('פג הזמן לבחירת איזור'));
        }, 30000); // 30 שניות timeout
        
        // האזנה להודעה מה-content script
        const messageListener = (message, sender) => {
            if (sender.tab?.id === tabId && message.action === 'areaSelected') {
                clearTimeout(timeout);
                chrome.runtime.onMessage.removeListener(messageListener);
                resolve(message.coordinates);
            } else if (sender.tab?.id === tabId && message.action === 'areaCancelled') {
                clearTimeout(timeout);
                chrome.runtime.onMessage.removeListener(messageListener);
                resolve(null);
            }
        };
        
        chrome.runtime.onMessage.addListener(messageListener);
    });
}

/**
 * חיתוך תמונה לפי קואורדינטות
 */
async function cropImage(dataUrl, coords) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        
        img.onload = () => {
            try {
                // יצירת canvas
                const canvas = new OffscreenCanvas(coords.width, coords.height);
                const ctx = canvas.getContext('2d');
                
                // חיתוך התמונה
                ctx.drawImage(
                    img,
                    coords.x, coords.y, coords.width, coords.height,
                    0, 0, coords.width, coords.height
                );
                
                // דחיסה והמרה ל-Data URL
                canvas.convertToBlob({
                    type: 'image/png',
                    quality: 0.85
                }).then(blob => {
                    const reader = new FileReader();
                    reader.onloadend = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
                
            } catch (error) {
                reject(error);
            }
        };
        
        img.onerror = () => reject(new Error('שגיאה בטעינת התמונה'));
        img.src = dataUrl;
    });
}

/**
 * התקנת התוסף - אתחול ראשוני
 */
chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('תוסף חומר פתוח הותקן בהצלחה');
        
        // פתיחת דף הסבר (אופציונלי)
        // chrome.tabs.create({ url: 'https://openstuff.co.il' });
    } else if (details.reason === 'update') {
        console.log('תוסף חומר פתוח עודכן לגרסה:', chrome.runtime.getManifest().version);
    }
});

/**
 * טיפול בשגיאות לא צפויות
 */
self.addEventListener('error', (event) => {
    console.error('שגיאה לא צפויה ב-service worker:', event.error);
});

self.addEventListener('unhandledrejection', (event) => {
    console.error('Promise נדחה ללא טיפול:', event.reason);
});

