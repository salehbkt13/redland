const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// آدرس‌هایی که اپ به ترتیب امتحان می‌کند. اگر هیچ‌کدام سایت ردلند را نشان ندادند،
// نسخه‌ی داخل خود اپ (پوشه‌ی site) باز می‌شود تا اپ همیشه کار کند.
const SITES = ['https://redland.wuaze.com/', 'http://redlandsmp.ir/', 'https://redlandsmp.ir/'];
const ORIGINS = SITES.map(u => new URL(u).origin);
const LOCAL = path.join(__dirname, 'site', 'index.html');
const readSafe = f => { try { return fs.readFileSync(path.join(__dirname, f), 'utf8'); } catch (e) { return ''; } };
const APP_CSS = readSafe('app-mode.css');
const APP_JS = readSafe('app-mode.js');

app.setAppUserModelId('ir.redlandsmp.app');

let win, splash, step = 0, token = 0, okFor = -1;
const STATE = () => path.join(app.getPath('userData'), 'window-state.json');
function loadState() { try { return JSON.parse(fs.readFileSync(STATE(), 'utf8')); } catch (e) { return {}; } }
function saveState() {
  try {
    if (!win || win.isDestroyed()) return;
    const b = win.getNormalBounds();
    fs.writeFileSync(STATE(), JSON.stringify({ width: b.width, height: b.height, max: win.isMaximized() }));
  } catch (e) {}
}
function openExternal(url) { if (/^https?:\/\//i.test(url)) shell.openExternal(url); }
function isOurs(url) { return url.startsWith('file:') || ORIGINS.some(o => url.startsWith(o)); }

function next() {
  if (!win || win.isDestroyed()) return;
  const my = ++token;
  if (step < SITES.length) {
    win.loadURL(SITES[step++]).catch(() => {});
    setTimeout(() => { if (my === token && win && !win.isDestroyed() && win.webContents.isLoading()) next(); }, 12000);
  } else {
    win.loadFile(LOCAL).catch(() => win.loadFile(path.join(__dirname, 'offline.html')));
  }
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const st = loadState();
  splash = new BrowserWindow({ width: 420, height: 300, frame: false, resizable: false, backgroundColor: '#090609', alwaysOnTop: true, skipTaskbar: true, icon: path.join(__dirname, 'icon.ico') });
  splash.loadFile(path.join(__dirname, 'splash.html'));

  win = new BrowserWindow({
    width: st.width || 1280, height: st.height || 800, minWidth: 420, minHeight: 600,
    backgroundColor: '#090609', show: false, title: 'REDLAND SMP',
    icon: path.join(__dirname, 'icon.ico'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  const reveal = () => {
    if (splash && !splash.isDestroyed()) splash.destroy();
    splash = null;
    if (win && !win.isDestroyed() && !win.isVisible()) { win.show(); if (st.max) win.maximize(); }
  };
  win.once('ready-to-show', reveal);
  setTimeout(reveal, 20000);
  win.on('close', saveState);

  // خطای اتصال: آدرس بعدی یا نسخه‌ی داخلی
  win.webContents.on('did-fail-load', (e, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3) return;
    if (url.startsWith('file:')) { win.loadFile(path.join(__dirname, 'offline.html'), { query: { u: SITES[0] } }).catch(() => {}); return; }
    next();
  });
  // اگر آدرس باز شد ولی سایت ردلند نبود (صبر می‌کند چون هاست‌های رایگان اول یک صفحه‌ی تأیید نشان می‌دهند)
  win.webContents.on('did-finish-load', () => {
    if (!/^https?:/i.test(win.webContents.getURL())) return;
    const my = token;
    let tries = 0;
    const retry = () => { if (++tries >= 10) next(); else setTimeout(poll, 1000); };
    const poll = () => {
      if (!win || win.isDestroyed() || my !== token || okFor === my) return;
      win.webContents.executeJavaScript('document.title').then(t => {
        if (/REDLAND/i.test(String(t))) okFor = my; else retry();
      }).catch(retry);
    };
    poll();
  });

  // ظاهر و رفتار مخصوص اپ (بدون صفحه‌ی خوش‌آمد و موسیقی، انیمیشن‌ها و ...)
  win.webContents.on('dom-ready', () => {
    const u = win.webContents.getURL();
    if (!isOurs(u) || u.includes('offline.html') || u.includes('splash.html')) return;
    if (APP_CSS) win.webContents.insertCSS(APP_CSS).catch(() => {});
    if (APP_JS) win.webContents.executeJavaScript(APP_JS).catch(() => {});
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url)) return { action: 'allow' };
    openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isOurs(url)) { e.preventDefault(); openExternal(url); }
  });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F5' || (i.control && i.key.toLowerCase() === 'r')) { win.webContents.reload(); e.preventDefault(); }
    if (i.control && (i.key === '=' || i.key === '+')) { win.webContents.setZoomLevel(Math.min(win.webContents.getZoomLevel() + 0.5, 3)); e.preventDefault(); }
    if (i.control && i.key === '-') { win.webContents.setZoomLevel(Math.max(win.webContents.getZoomLevel() - 0.5, -3)); e.preventDefault(); }
    if (i.control && i.key === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
    if (i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });

  next();
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
