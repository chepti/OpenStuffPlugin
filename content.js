/**
 * Content Script לבחירת איזור מסך
 * מזריק overlay אינטראקטיבי מעל הדף
 */

(function() {
    'use strict';
    
    // מניעת הזרקה כפולה
    if (window.__openstuff_overlay_active__) {
        return;
    }
    window.__openstuff_overlay_active__ = true;
    
    let overlay = null;
    let selectionBox = null;
    let startX = 0;
    let startY = 0;
    let isSelecting = false;
    
    /**
     * יצירת ה-overlay
     */
    function createOverlay() {
        // Container ראשי
        overlay = document.createElement('div');
        overlay.id = 'openstuff-capture-overlay';
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.3);
            cursor: crosshair;
            z-index: 2147483647;
            user-select: none;
        `;
        
        // תיבת בחירה
        selectionBox = document.createElement('div');
        selectionBox.style.cssText = `
            position: absolute;
            border: 3px solid #FF8C69;
            background: rgba(255, 140, 105, 0.1);
            box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.3);
            display: none;
            pointer-events: none;
        `;
        
        // הוראות
        const instructions = document.createElement('div');
        instructions.style.cssText = `
            position: fixed;
            top: 20px;
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #FF8C69 0%, #FF9D7A 100%);
            color: white;
            padding: 12px 24px;
            border-radius: 50px;
            font-family: 'Rubik', Arial, sans-serif;
            font-size: 14px;
            font-weight: 500;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            z-index: 2147483648;
            direction: rtl;
        `;
        instructions.textContent = '🎯 גרור עם העכבר לבחירת איזור | ESC לביטול';
        
        overlay.appendChild(selectionBox);
        overlay.appendChild(instructions);
        document.body.appendChild(overlay);
        
        // הוספת event listeners
        overlay.addEventListener('mousedown', onMouseDown);
        overlay.addEventListener('mousemove', onMouseMove);
        overlay.addEventListener('mouseup', onMouseUp);
        document.addEventListener('keydown', onKeyDown);
    }
    
    /**
     * התחלת בחירה
     */
    function onMouseDown(e) {
        isSelecting = true;
        startX = e.clientX;
        startY = e.clientY;
        
        selectionBox.style.left = startX + 'px';
        selectionBox.style.top = startY + 'px';
        selectionBox.style.width = '0px';
        selectionBox.style.height = '0px';
        selectionBox.style.display = 'block';
        
        e.preventDefault();
    }
    
    /**
     * גרירה - עדכון גודל התיבה
     */
    function onMouseMove(e) {
        if (!isSelecting) return;
        
        const currentX = e.clientX;
        const currentY = e.clientY;
        
        const width = Math.abs(currentX - startX);
        const height = Math.abs(currentY - startY);
        const left = Math.min(currentX, startX);
        const top = Math.min(currentY, startY);
        
        selectionBox.style.left = left + 'px';
        selectionBox.style.top = top + 'px';
        selectionBox.style.width = width + 'px';
        selectionBox.style.height = height + 'px';
        
        e.preventDefault();
    }
    
    /**
     * סיום בחירה
     */
    function onMouseUp(e) {
        if (!isSelecting) return;
        
        isSelecting = false;
        
        const currentX = e.clientX;
        const currentY = e.clientY;
        
        const width = Math.abs(currentX - startX);
        const height = Math.abs(currentY - startY);
        
        // בדיקת גודל מינימלי
        if (width < 50 || height < 50) {
            alert('האיזור שנבחר קטן מדי. נסה שוב עם איזור גדול יותר.');
            selectionBox.style.display = 'none';
            return;
        }
        
        const left = Math.min(currentX, startX);
        const top = Math.min(currentY, startY);
        
        // קבלת device pixel ratio לתמיכה במסכי Retina
        const dpr = window.devicePixelRatio || 1;
        
        // הסתרת השכבה *לפני* שליחת ההודעה לצילום
        if (overlay) {
            overlay.style.display = 'none';
        }

        // שליחת הקואורדינטות ל-background script
        chrome.runtime.sendMessage({
            action: 'areaSelected',
            coordinates: {
                x: Math.round(left * dpr),
                y: Math.round(top * dpr),
                width: Math.round(width * dpr),
                height: Math.round(height * dpr)
            }
        });
        
        // הסרת ה-overlay
        removeOverlay();
        
        e.preventDefault();
    }
    
    /**
     * טיפול במקשים - ESC לביטול
     */
    function onKeyDown(e) {
        if (e.key === 'Escape') {
            chrome.runtime.sendMessage({
                action: 'areaCancelled'
            });
            removeOverlay();
            e.preventDefault();
        }
    }
    
    /**
     * הסרת ה-overlay
     */
    function removeOverlay() {
        if (overlay) {
            overlay.removeEventListener('mousedown', onMouseDown);
            overlay.removeEventListener('mousemove', onMouseMove);
            overlay.removeEventListener('mouseup', onMouseUp);
            document.removeEventListener('keydown', onKeyDown);
            
            overlay.remove();
            overlay = null;
            selectionBox = null;
        }
        
        window.__openstuff_overlay_active__ = false;
    }
    
    // יצירת ה-overlay מיד עם הטעינה
    createOverlay();
    
})();

