const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  nativeImage,
  ipcMain,
  Notification,
  powerMonitor,
} = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

let autoUpdater = null;
try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

let mainWindow = null;
let tray = null;
let staticServer = null;
let isQuiting = false;
const appStartTimestamp = new Date().toISOString();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function getUserUpdateConfigPath() {
  return path.join(app.getPath('userData'), 'update-config.json');
}

function readUpdateConfig() {
  const userCfgPath = getUserUpdateConfigPath();
  if (fs.existsSync(userCfgPath)) {
    try {
      return JSON.parse(fs.readFileSync(userCfgPath, 'utf-8'));
    } catch {
      // Fallback to bundled
    }
  }
  const bundledPath = path.join(__dirname, 'update-config.json');
  if (fs.existsSync(bundledPath)) {
    try {
      return JSON.parse(fs.readFileSync(bundledPath, 'utf-8'));
    } catch {
      // Ignore
    }
  }
  return { feedUrl: '' };
}

function writeUpdateConfig(cfg) {
  const userCfgPath = getUserUpdateConfigPath();
  fs.mkdirSync(path.dirname(userCfgPath), { recursive: true });
  fs.writeFileSync(userCfgPath, JSON.stringify(cfg, null, 2), 'utf-8');
}

function sendUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('desktop:update-status', payload);
  }
}

function resolveWebRoot() {
  const packagedDist = path.join(__dirname, 'web-dist');
  if (fs.existsSync(path.join(packagedDist, 'index.html'))) {
    return packagedDist;
  }
  return path.join(__dirname, '..', 'dist');
}

function resolveAsset(filename, fallbackPublicName) {
  const localAsset = path.join(__dirname, 'assets', filename);
  if (fs.existsSync(localAsset)) return localAsset;
  return path.join(__dirname, '..', 'public', fallbackPublicName);
}

function startStaticServer(webRoot) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
      let filePath = path.join(webRoot, safePath === '/' ? 'index.html' : safePath);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(webRoot, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', () => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        resolve({ server, url: `http://127.0.0.1:${addr.port}` });
      });
    });

    server.listen(45820, '127.0.0.1', () => {
      resolve({ server, url: 'http://127.0.0.1:45820' });
    });
  });
}

function getOpenAtLogin() {
  return app.getLoginItemSettings().openAtLogin;
}

function setOpenAtLogin(enabled) {
  app.setLoginItemSettings({
    openAtLogin: enabled,
    path: app.getPath('exe'),
    args: ['--minimized'],
  });
}

function notifyRendererShutdown() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('desktop:system-shutdown', new Date().toISOString());
  }
}

function setupAutoUpdater() {
  if (!autoUpdater) return;
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    sendUpdateStatus({ status: 'checking' });
  });

  autoUpdater.on('update-available', (info) => {
    sendUpdateStatus({ status: 'available', version: info?.version });
    if (Notification.isSupported()) {
      new Notification({
        title: `Có bản cập nhật mới v${info?.version || ''}`,
        body: 'Mở Lịch Việt & Chấm Công để tải và cài đặt phiên bản mới.',
      }).show();
    }
  });

  autoUpdater.on('update-not-available', () => {
    sendUpdateStatus({ status: 'not-available', version: app.getVersion() });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdateStatus({
      status: 'downloading',
      percent: Math.round(progress?.percent || 0),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    sendUpdateStatus({ status: 'downloaded', version: info?.version });
  });

  autoUpdater.on('error', (err) => {
    sendUpdateStatus({ status: 'error', message: err?.message || 'Lỗi kiểm tra cập nhật' });
  });
}

async function runUpdateCheck() {
  if (!autoUpdater || !app.isPackaged) {
    return { ok: false, reason: 'Chỉ kiểm tra cập nhật trên bản cài đặt .exe đã đóng gói.' };
  }
  const cfg = readUpdateConfig();
  const feedUrl = (cfg?.feedUrl || '').trim();
  if (!feedUrl) {
    return { ok: false, reason: 'Chưa cấu hình Link máy chủ cập nhật trong mục Cài Đặt.' };
  }
  autoUpdater.setFeedURL({ provider: 'generic', url: feedUrl });
  await autoUpdater.checkForUpdates();
  return { ok: true };
}

function createTray() {
  const iconPath = resolveAsset('tray-icon.png', 'pwa-192x192.png');
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  tray = new Tray(icon);
  tray.setToolTip('Lịch Việt & Chấm Công — Đang theo dõi thời gian làm việc');

  const buildMenu = () =>
    Menu.buildFromTemplate([
      {
        label: 'Mở Lịch Việt & Chấm Công',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      {
        label: 'Thu gọn xuống khay',
        click: () => {
          if (mainWindow) mainWindow.hide();
        },
      },
      {
        label: 'Kiểm tra cập nhật',
        click: () => {
          if (mainWindow) {
            mainWindow.show();
            mainWindow.focus();
          }
          runUpdateCheck().catch(() => {});
        },
      },
      { type: 'separator' },
      {
        label: 'Khởi chạy cùng Windows',
        type: 'checkbox',
        checked: getOpenAtLogin(),
        click: (menuItem) => {
          setOpenAtLogin(menuItem.checked);
        },
      },
      { type: 'separator' },
      {
        label: 'Thoát hoàn toàn',
        click: () => {
          notifyRendererShutdown();
          isQuiting = true;
          setTimeout(() => app.quit(), 150);
        },
      },
    ]);

  tray.setContextMenu(buildMenu());
  tray.on('double-click', () => {
    if (!mainWindow) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

async function createWindow() {
  const startMinimized = process.argv.includes('--minimized');
  const appIcon = resolveAsset('icon.png', 'pwa-512x512.png');

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 700,
    show: !startMinimized,
    icon: appIcon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.LICH_VIET_URL) {
    await mainWindow.loadURL(process.env.LICH_VIET_URL);
  } else {
    const webRoot = resolveWebRoot();
    const srv = await startStaticServer(webRoot);
    staticServer = srv.server;
    await mainWindow.loadURL(srv.url);
  }

  mainWindow.on('close', (event) => {
    if (!isQuiting) {
      event.preventDefault();
      mainWindow.hide();
      if (Notification.isSupported()) {
        new Notification({
          title: 'Lịch Việt & Chấm Công vẫn đang chạy ngầm',
          body: 'Ứng dụng đã thu gọn xuống khay hệ thống (System Tray) và tiếp tục tự động chấm công.',
        }).show();
      }
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    if (app.isPackaged && !getOpenAtLogin()) {
      setOpenAtLogin(true);
    }
    setupAutoUpdater();
    await createWindow();
    createTray();

    // Tự động kiểm tra bản cập nhật sau khi khởi chạy 6 giây và mỗi 4 giờ
    setTimeout(() => runUpdateCheck().catch(() => {}), 6000);
    setInterval(() => runUpdateCheck().catch(() => {}), 4 * 60 * 60 * 1000);

    powerMonitor.on('shutdown', () => {
      notifyRendererShutdown();
      isQuiting = true;
    });

    powerMonitor.on('suspend', () => {
      notifyRendererShutdown();
    });
  });

  app.on('before-quit', () => {
    notifyRendererShutdown();
    isQuiting = true;
    if (staticServer) {
      staticServer.close();
    }
  });
}

ipcMain.handle('desktop:get-boot-info', () => ({
  platform: process.platform,
  appStartTimestamp,
  openAtLogin: getOpenAtLogin(),
}));

ipcMain.handle('desktop:set-open-at-login', (_evt, enabled) => {
  setOpenAtLogin(Boolean(enabled));
  return getOpenAtLogin();
});

ipcMain.handle('desktop:hide-to-tray', () => {
  if (mainWindow) mainWindow.hide();
});

ipcMain.handle('desktop:show-window', () => {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.focus();
  }
});

ipcMain.handle('desktop:get-update-config', () => {
  const cfg = readUpdateConfig();
  return {
    feedUrl: cfg.feedUrl || '',
    appVersion: app.getVersion(),
    isPackaged: app.isPackaged,
  };
});

ipcMain.handle('desktop:set-update-url', (_evt, feedUrl) => {
  const cleanUrl = String(feedUrl || '').trim();
  writeUpdateConfig({ feedUrl: cleanUrl });
  return { feedUrl: cleanUrl };
});

ipcMain.handle('desktop:check-for-updates', async () => {
  try {
    return await runUpdateCheck();
  } catch (err) {
    return { ok: false, reason: err?.message || 'Lỗi kiểm tra cập nhật' };
  }
});

ipcMain.handle('desktop:download-update', async () => {
  if (!autoUpdater) return false;
  await autoUpdater.downloadUpdate();
  return true;
});

ipcMain.handle('desktop:install-update', () => {
  if (!autoUpdater) return;
  isQuiting = true;
  autoUpdater.quitAndInstall(false, true);
});
