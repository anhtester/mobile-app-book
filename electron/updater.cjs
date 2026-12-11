// Kiểm tra / tải / cài bản mới của app desktop từ GitHub Releases (electron-updater).
// - Windows (bản đã cài bằng bộ cài NSIS): tự tải bản mới, khởi động lại là cài xong.
// - macOS: tự cập nhật cần app ký bằng Apple Developer ID ⇒ chỉ báo có bản mới và mở trang tải.
// - Chạy từ source (`bun run desktop`): không cập nhật được ⇒ mở trang tải.
// Nguồn kiểm tra: release "Latest" của github.com/anhtester/mobile-app-book (file latest.yml đi kèm bộ cài).
// Thử với server riêng: biến môi trường BOOK_UPDATE_URL = thư mục chứa latest.yml + bộ cài (provider generic).
const { app, dialog, shell } = require('electron');

const { t } = require('./menu-i18n.cjs');

const RELEASES_URL = 'https://github.com/anhtester/mobile-app-book/releases/latest';

/** Tự cập nhật được: bản đã đóng gói trên Windows */
const canAutoUpdate = () => app.isPackaged && process.platform === 'win32';

let updater = null;
let busy = false;

function getUpdater() {
  if (updater) return updater;
  // Nạp lúc cần: chạy từ source / macOS không phải tải module này
  ({ autoUpdater: updater } = require('electron-updater'));
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  if (process.env.BOOK_UPDATE_URL) {
    updater.setFeedURL({ provider: 'generic', url: process.env.BOOK_UPDATE_URL });
  }
  return updater;
}

function showBox(win, options) {
  const opts = { noLink: true, ...options };
  return win && !win.isDestroyed() ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
}

async function offerDownloadPage(win, lang, message, detail) {
  const { response } = await showBox(win, {
    type: 'info',
    title: t(lang, 'updateTitle'),
    message,
    detail,
    buttons: [t(lang, 'openDownloadPage'), t(lang, 'close')],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) shell.openExternal(RELEASES_URL);
}

/**
 * @param {{ getWindow: () => Electron.BrowserWindow | null, getLanguage: () => string, silent?: boolean }} ctx
 *   silent = true: kiểm tra ngầm lúc mở app, chỉ lên tiếng khi CÓ bản mới (không báo "đã mới nhất" hay lỗi mạng).
 */
async function checkForUpdates({ getWindow, getLanguage, silent = false }) {
  const lang = getLanguage();
  const win = getWindow();

  if (!canAutoUpdate()) {
    if (!silent) {
      const detail = app.isPackaged ? t(lang, 'updateMacDetail') : t(lang, 'updateDevDetail');
      await offerDownloadPage(win, lang, `${t(lang, 'currentVersion')}: ${app.getVersion()}`, detail);
    }
    return;
  }
  if (busy) return;
  busy = true;

  try {
    const au = getUpdater();
    const result = await au.checkForUpdates();
    const latest = result?.updateInfo?.version;

    if (!result?.isUpdateAvailable || !latest) {
      if (!silent) {
        await showBox(win, {
          type: 'info',
          title: t(lang, 'updateTitle'),
          message: t(lang, 'upToDate'),
          detail: `${t(lang, 'currentVersion')}: ${app.getVersion()}`,
          buttons: ['OK'],
        });
      }
      return;
    }

    const { response } = await showBox(win, {
      type: 'info',
      title: t(lang, 'updateTitle'),
      message: t(lang, 'updateAvailable').replace('{version}', latest),
      detail: `${t(lang, 'currentVersion')}: ${app.getVersion()}\n${t(lang, 'updateAvailableDetail')}`,
      buttons: [t(lang, 'downloadAndInstall'), t(lang, 'later')],
      defaultId: 0,
      cancelId: 1,
    });
    if (response !== 0) return;

    // Tiến độ tải hiện trên nút app ở taskbar
    const onProgress = (p) => getWindow()?.setProgressBar(Math.max(0, Math.min(1, p.percent / 100)));
    au.on('download-progress', onProgress);
    try {
      await au.downloadUpdate();
    } finally {
      au.removeListener('download-progress', onProgress);
      getWindow()?.setProgressBar(-1);
    }

    const ready = await showBox(getWindow(), {
      type: 'info',
      title: t(lang, 'updateTitle'),
      message: t(lang, 'updateReady').replace('{version}', latest),
      detail: t(lang, 'updateReadyDetail'),
      buttons: [t(lang, 'restartNow'), t(lang, 'later')],
      defaultId: 0,
      cancelId: 1,
    });
    if (ready.response === 0) {
      // isSilent = true: cài đè vào đúng thư mục cũ, không hỏi lại; isForceRunAfter = true: mở lại app
      setImmediate(() => au.quitAndInstall(true, true));
    }
  } catch (error) {
    if (!silent) {
      await offerDownloadPage(win, lang, t(lang, 'updateError'), String(error?.message ?? error));
    }
  } finally {
    busy = false;
  }
}

module.exports = { checkForUpdates };
