/**
 * Service Worker לתוסף חומר פתוח
 * מטפל בצילומי מסך והזרקת content scripts
 */

// האזנה להודעות מה-popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'captureArea') { // נשאר לתאימות לאחור, למרות שלא בשימוש כרגע
        handleCaptureArea(request.tabId)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // יאפשר תגובה אסינכרונית
    } else if (request.action === 'initiateCapture') {
        // התהליך החדש: צלם ושמור ב-storage
        handleAndStoreCapture(request.tabId);
        // אין צורך לשלוח תגובה חזרה ל-popup כי הוא נסגר
    }
});

/**
 * פונקציית מעטפת חדשה: מפעילה צילום ושומרת את התוצאה
 */
async function handleAndStoreCapture(tabId) {
    try {
        // עדכון התג לחיווי על תחילת התהליך
        await chrome.action.setBadgeText({ text: '...', tabId });
        await chrome.action.setBadgeBackgroundColor({ color: '#4A90E2', tabId });

        const result = await handleCaptureArea(tabId);
        if (result && result.success && result.dataUrl) {
            // שמור את התמונה ב-storage
            await chrome.storage.local.set({ capturedImage: result.dataUrl });
            
            // עדכון התג לחיווי הצלחה
            await chrome.action.setBadgeText({ text: '✅', tabId });
            await chrome.action.setBadgeBackgroundColor({ color: '#68b85e', tabId });
        } else {
            // עדכון התג לחיווי ביטול או כישלון
            await chrome.action.setBadgeText({ text: '❌', tabId });
            await chrome.action.setBadgeBackgroundColor({ color: '#ff6b6b', tabId });
        }
    } catch (error) {
        console.error('שגיאה בתהליך הצילום והשמירה:', error);
        await chrome.action.setBadgeText({ text: '❌', tabId });
        await chrome.action.setBadgeBackgroundColor({ color: '#ff6b6b', tabId });
    } finally {
        // ניקוי התג לאחר 4 שניות
        setTimeout(async () => {
            await chrome.action.setBadgeText({ text: '', tabId });
        }, 4000);
    }
}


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
    try {
        // המרת dataUrl ל-blob, יצירת bitmap, וחיתוך באמצעות OffscreenCanvas
        // גישה זו מודרנית ועובדת בתוך Service Worker, בניגוד לשימוש ב- new Image()
        const response = await fetch(dataUrl);
        const blob = await response.blob();
        const imageBitmap = await createImageBitmap(blob);

        const canvas = new OffscreenCanvas(coords.width, coords.height);
        const ctx = canvas.getContext('2d');

        ctx.drawImage(
            imageBitmap,
            coords.x, coords.y, coords.width, coords.height, // source rect
            0, 0, coords.width, coords.height              // destination rect
        );

        // המרת ה-canvas בחזרה ל-dataUrl
        const resultBlob = await canvas.convertToBlob({ type: 'image/png' });
        
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = (err) => reject(new Error('שגיאה בהמרת התמונה החתוכה חזרה ל-dataUrl'));
            reader.readAsDataURL(resultBlob);
        });

    } catch (error) {
        console.error('שגיאה קריטית בחיתוך התמונה:', error);
        throw new Error('שגיאה בעיבוד התמונה');
    }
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

