// Kiểm tra / tải / cài bản mới của app desktop từ GitHub Releases.
// - Windows, bản đã cài bằng bộ cài NSIS: electron-updater đọc latest.yml của release "Latest",
//   tải bộ cài mới (kiểm SHA-512), khởi động lại là cài xong.
// - macOS và bản chạy từ source: không tự cài được (macOS cần ký Apple Developer ID) ⇒ hỏi API GitHub
//   phiên bản mới nhất, có bản mới thì báo và mở trang tải.
// Thử với server riêng (Windows): BOOK_UPDATE_URL = thư mục chứa latest.yml + bộ cài (provider generic).
const { app, net, dialog, shell } = require('electron');

const { t } = require('./menu-i18n.cjs');

const REPO = 'anhtester/mobile-app-book';
const RELEASES_URL = `https://github.com/${REPO}/releases/latest`;
const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;

/** Tự cài bản mới được: bản đã đóng gói trên Windows */
const canAutoInstall = () => app.isPackaged && process.platform === 'win32';

let updater = null;
let busy = false;

function getUpdater() {
  if (updater) return updater;
  // Nạp lúc cần: macOS / chạy từ source không dùng tới module này
  ({ autoUpdater: updater } = require('electron-updater'));
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  if (process.env.BOOK_UPDATE_URL) {
    updater.setFeedURL({ provider: 'generic', url: process.env.BOOK_UPDATE_URL });
  }
  return updater;
}

/** So hai phiên bản dạng x.y.z (bỏ tiền tố v): a mới hơn b? */
function isNewer(a, b) {
  const parse = (v) => String(v).replace(/^v/i, '').split(/[.+-]/).slice(0, 3).map((n) => Number.parseInt(n, 10) || 0);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i += 1) {
    if (x[i] !== y[i]) return x[i] > y[i];
  }
  return false;
}

/** Phiên bản của release "Latest" trên GitHub (VD tag v1.0.1 → "1.0.1") */
async function fetchLatestVersion() {
  const res = await net.fetch(LATEST_API, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'BookAnhTester-Desktop' },
  });
  if (!res.ok) throw new Error(`GitHub API ${res.status}`);
  const { tag_name: tag } = await res.json();
  if (!tag) throw new Error('GitHub API: release has no tag');
  return String(tag).replace(/^v/i, '');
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

function showUpToDate(win, lang) {
  return showBox(win, {
    type: 'info',
    title: t(lang, 'updateTitle'),
    message: t(lang, 'upToDate'),
    detail: `${t(lang, 'currentVersion')}: ${app.getVersion()}`,
    buttons: ['OK'],
  });
}

/** macOS / chạy từ source: chỉ so phiên bản với GitHub, có bản mới thì mở trang tải */
async function checkWithoutInstall(win, lang, silent) {
  const latest = await fetchLatestVersion();
  if (!isNewer(latest, app.getVersion())) {
    if (!silent) await showUpToDate(win, lang);
    return;
  }
  const detail = app.isPackaged ? t(lang, 'updateMacDetail') : t(lang, 'updateDevDetail');
  await offerDownloadPage(
    win,
    lang,
    t(lang, 'updateAvailable').replace('{version}', latest),
    `${t(lang, 'currentVersion')}: ${app.getVersion()}\n${detail}`
  );
}

/** Windows (đã cài): hỏi → tải (tiến độ trên taskbar) → hỏi khởi động lại để cài */
async function checkAndInstall(getWindow, lang, silent) {
  const au = getUpdater();
  const result = await au.checkForUpdates();
  const latest = result?.updateInfo?.version;

  if (!result?.isUpdateAvailable || !latest) {
    if (!silent) await showUpToDate(getWindow(), lang);
    return;
  }

  const { response } = await showBox(getWindow(), {
    type: 'info',
    title: t(lang, 'updateTitle'),
    message: t(lang, 'updateAvailable').replace('{version}', latest),
    detail: `${t(lang, 'currentVersion')}: ${app.getVersion()}\n${t(lang, 'updateAvailableDetail')}`,
    buttons: [t(lang, 'downloadAndInstall'), t(lang, 'later')],
    defaultId: 0,
    cancelId: 1,
  });
  if (response !== 0) return;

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
}

/**
 * @param {{ getWindow: () => Electron.BrowserWindow | null, getLanguage: () => string, silent?: boolean }} ctx
 *   silent = true: kiểm tra ngầm lúc mở app, chỉ lên tiếng khi CÓ bản mới (không báo "đã mới nhất" hay lỗi mạng).
 */
async function checkForUpdates({ getWindow, getLanguage, silent = false }) {
  const lang = getLanguage();

  if (busy) {
    // Đang kiểm tra ngầm / đang tải / đang hỏi người dùng: bấm thêm thì báo, không chạy chồng
    if (!silent) {
      await showBox(getWindow(), {
        type: 'info',
        title: t(lang, 'updateTitle'),
        message: t(lang, 'updateBusy'),
        buttons: ['OK'],
      });
    }
    return;
  }
  busy = true;

  try {
    if (canAutoInstall()) await checkAndInstall(getWindow, lang, silent);
    else await checkWithoutInstall(getWindow(), lang, silent);
  } catch (error) {
    if (!silent) {
      await offerDownloadPage(getWindow(), lang, t(lang, 'updateError'), String(error?.message ?? error));
    }
  } finally {
    busy = false;
  }
}

module.exports = { checkForUpdates, isNewer };
