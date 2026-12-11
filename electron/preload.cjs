// Cầu nối an toàn giữa giao diện React và main process (contextIsolation + sandbox).
// Giao diện chỉ thấy `window.bookDesktop`; không có Node.js / ipcRenderer trong trang.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bookDesktop', {
  platform: process.platform,
  info: () => ipcRenderer.invoke('app:info'),
  setLanguage: (lang) => ipcRenderer.send('app:language', lang),
  zoom: {
    get: () => ipcRenderer.invoke('zoom:get'),
    set: (factor) => ipcRenderer.invoke('zoom:set', factor),
    zoomIn: () => ipcRenderer.invoke('zoom:in'),
    zoomOut: () => ipcRenderer.invoke('zoom:out'),
    reset: () => ipcRenderer.invoke('zoom:reset'),
    /** Trả về hàm huỷ đăng ký */
    onChange: (callback) => {
      const listener = (_event, factor) => callback(factor);
      ipcRenderer.on('zoom:changed', listener);
      return () => ipcRenderer.removeListener('zoom:changed', listener);
    },
  },
});

// ----------------------------------------------------------------------
// Locator cho Appium WinCore / Mac2: Chromium đưa `id` HTML ra AutomationId, nhưng phần tử chỉ chứa chữ
// (VD dòng lỗi `<p id="sign-in-email-helper-text">Email is required.</p>`) bị gộp vào nút Text con,
// mất AutomationId. Gắn aria-label = đúng chữ đó thì phần tử được giữ lại, có AutomationId và Name = chữ.
// Chỉ chạy ở bản desktop, chỉ đụng phần tử: có id, không role, không aria-label do app đặt, toàn chữ.
// ----------------------------------------------------------------------
const MIRROR_ATTR = 'data-desktop-label';
const TEXT_TAGS = new Set(['P', 'SPAN', 'DIV', 'LABEL', 'SMALL', 'STRONG', 'B', 'EM', 'LI', 'TD', 'TH', 'DT', 'DD']);

function onlyText(el) {
  return el.childNodes.length > 0 && [...el.childNodes].every((n) => n.nodeType === Node.TEXT_NODE);
}

function mirrorLabel(el) {
  if (!(el instanceof HTMLElement) || !el.id || !TEXT_TAGS.has(el.tagName) || el.hasAttribute('role')) return;
  const ours = el.hasAttribute(MIRROR_ATTR);
  if (el.hasAttribute('aria-label') && !ours) return;
  const text = onlyText(el) ? el.textContent.trim() : '';
  if (text) {
    if (el.getAttribute('aria-label') !== text) el.setAttribute('aria-label', text);
    el.setAttribute(MIRROR_ATTR, '');
  } else if (ours) {
    el.removeAttribute('aria-label');
    el.removeAttribute(MIRROR_ATTR);
  }
}

function scan(root) {
  if (root instanceof HTMLElement) mirrorLabel(root);
  if (root.querySelectorAll) root.querySelectorAll('[id]').forEach(mirrorLabel);
}

window.addEventListener('DOMContentLoaded', () => {
  scan(document.body);
  new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      if (m.type === 'characterData') {
        mirrorLabel(m.target.parentElement);
      } else {
        if (m.target instanceof HTMLElement) mirrorLabel(m.target);
        m.addedNodes.forEach((n) => (n.nodeType === Node.TEXT_NODE ? mirrorLabel(n.parentElement) : scan(n)));
      }
    });
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
});
