// Bản desktop (Windows / macOS) của app Book AnhTester, đóng gói bằng Electron.
// Giao diện là bản build React ở `dist/` (chung code với app Android / iOS), phục vụ qua giao thức
// riêng `app://book`. Request `/api/*` được main process chuyển tiếp sang backend (mặc định production),
// nên không cần CORS và cookie refresh token nằm trong session của Electron.
const fs = require('node:fs');
const path = require('node:path');
const {
  app,
  net,
  Menu,
  shell,
  dialog,
  ipcMain,
  protocol,
  screen,
  BrowserWindow,
} = require('electron');

const { t } = require('./menu-i18n.cjs');
const { checkForUpdates } = require('./updater.cjs');

const SCHEME = 'app';
const HOST = 'book';
const APP_ORIGIN = `${SCHEME}://${HOST}`;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON = path.join(__dirname, 'resources', 'icon.png');

// Dev: `bun run desktop:dev` đặt ELECTRON_DEV_URL = web dev của Vite, `/api` đi qua proxy Vite sang backend local
const DEV_URL = process.env.ELECTRON_DEV_URL;
// Backend mà bản đóng gói gọi tới: `--api-url=http://localhost:4566` hoặc biến BOOK_API_URL
const API_ORIGIN = (argValue('--api-url') || process.env.BOOK_API_URL || 'https://book.anhtester.com').replace(/\/+$/, '');
const WEBSITE = 'https://book.anhtester.com';

// Tỉ lệ giao diện kiểu Telegram: 80% → 200%, mỗi nấc 10%
const ZOOM = { min: 0.8, max: 2, step: 0.1, default: 1 };

// Thanh cuộn kiểu app desktop (Telegram): mảnh, không mũi tên, nền trong suốt, chỉ hiện khi rê chuột vào
// vùng cuộn. Chỉ áp cho bản desktop; web / Android / iOS giữ thanh cuộn của hệ điều hành.
const DESKTOP_CSS = `
  ::-webkit-scrollbar { width: 10px; height: 10px; background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
  ::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-thumb {
    border-radius: 10px;
    border: 3px solid transparent;
    background-clip: padding-box;
    background-color: transparent;
  }
  :hover::-webkit-scrollbar-thumb { background-color: rgba(99, 115, 129, 0.35); }
  ::-webkit-scrollbar-thumb:hover { background-color: rgba(99, 115, 129, 0.6); }
  ::-webkit-scrollbar-thumb:active { background-color: rgba(99, 115, 129, 0.75); }
`;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

// Phải khai báo trước sự kiện `ready`: `standard` để router dùng đường dẫn như web, `secure` để có localStorage
protocol.registerSchemesAsPrivileged([
  {
    scheme: SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
]);

// Cửa sổ bị che (IDE, terminal đè lên) thì Chromium mặc định ngừng vẽ và ngừng cập nhật cây accessibility
// ⇒ Appium WinCore đọc phải cây cũ. Tắt cơ chế đó: app demo cho automation cần cây luôn đúng.
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

// Đặt tên trước khi đọc bất kỳ đường dẫn nào: userData = %APPDATA%\Book AnhTester (macOS: ~/Library/Application Support/Book AnhTester)
app.setName('Book AnhTester');

/** @type {BrowserWindow | null} */
let mainWindow = null;
let language = 'en';
const settings = loadSettings();

// ---------------------------------------------------------------------- settings

function settingsFile() {
  return path.join(app.getPath('userData'), 'desktop-settings.json');
}

function loadSettings() {
  try {
    return JSON.parse(fs.readFileSync(settingsFile(), 'utf-8'));
  } catch {
    return {};
  }
}

function saveSettings() {
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (error) {
    console.error('Không ghi được desktop-settings.json:', error);
  }
}

function argValue(name) {
  const hit = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : undefined;
}

// ---------------------------------------------------------------------- zoom

/** Làm tròn về nấc 10% gần nhất và giữ trong khoảng cho phép */
function normalizeZoom(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return ZOOM.default;
  const rounded = Math.round(n / ZOOM.step) * ZOOM.step;
  return Math.min(ZOOM.max, Math.max(ZOOM.min, Number(rounded.toFixed(2))));
}

function currentZoom() {
  return normalizeZoom(settings.zoomFactor ?? ZOOM.default);
}

function applyZoom(value) {
  const factor = normalizeZoom(value);
  settings.zoomFactor = factor;
  saveSettings();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.setZoomFactor(factor);
    mainWindow.webContents.send('zoom:changed', factor);
  }
  // Nhãn "Tỉ lệ: 120%" trong menu Xem đi theo zoom hiện tại
  buildMenu();
  return factor;
}

const zoomIn = () => applyZoom(currentZoom() + ZOOM.step);
const zoomOut = () => applyZoom(currentZoom() - ZOOM.step);
const zoomReset = () => applyZoom(ZOOM.default);

/**
 * Phím tắt zoom xử lý ở đây (không qua accelerator của menu) để bắt đủ các biến thể:
 * Ctrl + `=` / `+` / phím + bàn phím số, Ctrl + `-`, Ctrl + `0`. Trên macOS là Cmd.
 */
function handleZoomKeys(event, input) {
  if (input.type !== 'keyDown' || input.alt) return;
  const mod = process.platform === 'darwin' ? input.meta : input.control;
  if (!mod) return;

  const { key, code } = input;
  if (key === '=' || key === '+' || code === 'NumpadAdd') {
    event.preventDefault();
    zoomIn();
  } else if (key === '-' || key === '_' || code === 'NumpadSubtract') {
    event.preventDefault();
    zoomOut();
  } else if ((key === '0' && !input.shift) || code === 'Numpad0') {
    event.preventDefault();
    zoomReset();
  }
}

// ---------------------------------------------------------------------- app:// protocol

async function handleAppRequest(request) {
  const url = new URL(request.url);
  if (url.host !== HOST) {
    return new Response('Not found', { status: 404 });
  }
  if (url.pathname === '/api' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/view-file/')) {
    return proxyToBackend(request, url);
  }
  return serveStatic(url.pathname);
}

async function serveStatic(pathname) {
  let relative;
  try {
    relative = decodeURIComponent(pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const file = path.normalize(path.join(DIST_DIR, relative));
  const insideDist = file === DIST_DIR || file.startsWith(DIST_DIR + path.sep);

  // Đường dẫn không phải file (route của React Router như /sign-in, /book-management) → index.html
  let target = path.join(DIST_DIR, 'index.html');
  if (insideDist && path.extname(file) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    target = file;
  }

  try {
    const body = await fs.promises.readFile(target);
    const type = MIME[path.extname(target).toLowerCase()] ?? 'application/octet-stream';
    return new Response(body, { status: 200, headers: { 'content-type': type } });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

async function proxyToBackend(request, url) {
  const headers = new Headers(request.headers);
  // Backend thấy đây là request từ server, không phải từ một trang web khác origin
  ['host', 'origin', 'referer', 'cookie'].forEach((name) => headers.delete(name));

  const init = { method: request.method, headers, credentials: 'include', redirect: 'manual' };
  if (!['GET', 'HEAD'].includes(request.method)) {
    init.body = request.body;
    init.duplex = 'half';
  }

  let response;
  try {
    response = await net.fetch(`${API_ORIGIN}${url.pathname}${url.search}`, init);
  } catch (error) {
    return new Response(JSON.stringify({ msg: `Không kết nối được ${API_ORIGIN}: ${error.message}` }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }

  const out = new Headers(response.headers);
  // net.fetch đã giải nén body: giữ content-encoding thì renderer giải nén lần nữa và hỏng dữ liệu
  ['content-encoding', 'content-length', 'set-cookie', 'transfer-encoding'].forEach((name) => out.delete(name));
  [...out.keys()].filter((name) => name.startsWith('access-control-')).forEach((name) => out.delete(name));

  const noBody = [101, 204, 205, 304].includes(response.status) || request.method === 'HEAD';
  return new Response(noBody ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: out,
  });
}

// ---------------------------------------------------------------------- menu

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const zoomLabel = `${t(language, 'zoomLevel')}: ${Math.round(currentZoom() * 100)}%`;

  /** @type {Electron.MenuItemConstructorOptions[]} */
  const template = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { label: t(language, 'about'), click: showAbout },
              { label: t(language, 'checkUpdates'), click: () => runUpdateCheck(false) },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit', label: t(language, 'quit') },
            ],
          },
        ]
      : []),
    {
      id: 'menu-file',
      label: t(language, 'file'),
      submenu: [
        { id: 'menu-reload', label: t(language, 'reload'), accelerator: 'CmdOrCtrl+R', click: () => mainWindow?.reload() },
        { type: 'separator' },
        isMac
          ? { id: 'menu-close', label: t(language, 'closeWindow'), role: 'close' }
          : { id: 'menu-exit', label: t(language, 'exit'), accelerator: 'Alt+F4', click: () => app.quit() },
      ],
    },
    { role: 'editMenu', label: t(language, 'edit') },
    {
      id: 'menu-view',
      label: t(language, 'view'),
      submenu: [
        { id: 'menu-zoom-level', label: zoomLabel, enabled: false },
        { id: 'menu-zoom-in', label: t(language, 'zoomIn'), accelerator: 'CmdOrCtrl+=', click: zoomIn },
        { id: 'menu-zoom-out', label: t(language, 'zoomOut'), accelerator: 'CmdOrCtrl+-', click: zoomOut },
        { id: 'menu-zoom-reset', label: t(language, 'zoomReset'), accelerator: 'CmdOrCtrl+0', click: zoomReset },
        { type: 'separator' },
        { id: 'menu-fullscreen', label: t(language, 'fullscreen'), role: 'togglefullscreen' },
        { id: 'menu-devtools', label: t(language, 'devtools'), role: 'toggleDevTools' },
      ],
    },
    {
      id: 'menu-help',
      label: t(language, 'help'),
      submenu: [
        { id: 'menu-website', label: t(language, 'website'), click: () => shell.openExternal(WEBSITE) },
        { id: 'menu-api-docs', label: t(language, 'apiDocs'), click: () => shell.openExternal(`${WEBSITE}/swagger`) },
        ...(isMac
          ? []
          : [
              { type: 'separator' },
              { id: 'menu-check-updates', label: t(language, 'checkUpdates'), click: () => runUpdateCheck(false) },
              { id: 'menu-about', label: t(language, 'about'), click: showAbout },
            ]),
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** Kiểm tra bản mới (electron/updater.cjs). silent = true: kiểm tra ngầm lúc mở app */
function runUpdateCheck(silent) {
  checkForUpdates({ getWindow: () => mainWindow, getLanguage: () => language, silent });
}

function showAbout() {
  const detail = [
    `${t(language, 'version')}: ${app.getVersion()}`,
    `Electron: ${process.versions.electron} · Chromium: ${process.versions.chrome}`,
    `API: ${DEV_URL ? `${DEV_URL} (Vite proxy)` : API_ORIGIN}`,
  ].join('\n');
  const options = {
    type: 'info',
    title: t(language, 'about'),
    message: 'Book AnhTester',
    detail,
    buttons: ['OK'],
    noLink: true,
  };
  if (mainWindow) dialog.showMessageBox(mainWindow, options);
  else dialog.showMessageBox(options);
}

// ---------------------------------------------------------------------- window

/**
 * Vị trí cửa sổ đã lưu chỉ dùng lại khi còn nằm trên một màn hình đang cắm (ít nhất 100×100 px nhìn thấy).
 * Lần trước đặt ở màn hình phụ đã rút ra thì bỏ x / y để cửa sổ mở giữa màn hình chính, không bị "mất tích".
 */
function restorableBounds() {
  const saved = settings.bounds;
  if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return saved ?? {};
  const visible = screen.getAllDisplays().some(({ workArea: a }) => {
    const w = Math.min(saved.x + saved.width, a.x + a.width) - Math.max(saved.x, a.x);
    const h = Math.min(saved.y + saved.height, a.y + a.height) - Math.max(saved.y, a.y);
    return w >= 100 && h >= 100;
  });
  return visible ? saved : { width: saved.width, height: saved.height };
}

function createWindow() {
  const bounds = restorableBounds();
  mainWindow = new BrowserWindow({
    width: bounds.width ?? 1200,
    height: bounds.height ?? 820,
    x: bounds.x,
    y: bounds.y,
    minWidth: 380,
    minHeight: 560,
    title: 'Book AnhTester',
    ...(fs.existsSync(ICON) && { icon: ICON }),
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  // Tiêu đề cửa sổ cố định (không đổi theo <title> từng trang) để Appium WinCore / Mac2 bắt cửa sổ ổn định
  mainWindow.on('page-title-updated', (event) => event.preventDefault());
  if (settings.maximized) mainWindow.maximize();
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
    // Kiểm tra ngầm sau vài giây (chờ app báo ngôn ngữ cho menu); chỉ lên tiếng khi có bản mới.
    // Test automation mở app với `--no-update-check` để hộp thoại cập nhật không chen vào giữa test.
    const skip = process.argv.includes('--no-update-check') || process.env.BOOK_NO_UPDATE_CHECK;
    if (app.isPackaged && !skip) setTimeout(() => runUpdateCheck(true), 8000);
  });

  const { webContents } = mainWindow;
  webContents.on('dom-ready', () => webContents.insertCSS(DESKTOP_CSS));
  webContents.on('did-finish-load', () => webContents.setZoomFactor(currentZoom()));
  webContents.on('before-input-event', handleZoomKeys);
  // Ctrl + lăn chuột
  webContents.on('zoom-changed', (_event, direction) => (direction === 'in' ? zoomIn() : zoomOut()));

  // Link ra ngoài (website, Swagger, mạng xã hội) mở bằng trình duyệt mặc định, không mở cửa sổ Electron mới
  webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:|^mailto:|^tel:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event, url) => {
    const allowed = url.startsWith(APP_ORIGIN) || (DEV_URL && url.startsWith(DEV_URL));
    if (!allowed) {
      event.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });

  const rememberBounds = () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    settings.maximized = mainWindow.isMaximized();
    if (!settings.maximized && !mainWindow.isMinimized() && !mainWindow.isFullScreen()) {
      settings.bounds = mainWindow.getBounds();
    }
    saveSettings();
  };
  mainWindow.on('close', rememberBounds);
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.loadURL(DEV_URL || `${APP_ORIGIN}/`);
}

// ---------------------------------------------------------------------- IPC

ipcMain.handle('zoom:get', () => ({ factor: currentZoom(), ...ZOOM }));
ipcMain.handle('zoom:set', (_event, value) => applyZoom(value));
ipcMain.handle('zoom:in', () => zoomIn());
ipcMain.handle('zoom:out', () => zoomOut());
ipcMain.handle('zoom:reset', () => zoomReset());
ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  platform: process.platform,
  apiOrigin: DEV_URL ? DEV_URL : API_ORIGIN,
}));
ipcMain.on('app:language', (_event, lang) => {
  const next = lang === 'vi' ? 'vi' : 'en';
  if (next === language) return;
  language = next;
  buildMenu();
});

// ---------------------------------------------------------------------- lifecycle

if (process.platform === 'win32') app.setAppUserModelId('com.anhtester.book.desktop');

app.whenReady().then(() => {
  // Luôn dựng cây accessibility: Appium WinCore (UI Automation) / Mac2 đọc được ngay từ màn đầu
  app.setAccessibilitySupportEnabled(true);
  protocol.handle(SCHEME, handleAppRequest);
  buildMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
