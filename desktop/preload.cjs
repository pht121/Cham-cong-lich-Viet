const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', {
  isDesktopApp: true,
  getBootInfo: () => ipcRenderer.invoke('desktop:get-boot-info'),
  setOpenAtLogin: (enabled) => ipcRenderer.invoke('desktop:set-open-at-login', enabled),
  hideToTray: () => ipcRenderer.invoke('desktop:hide-to-tray'),
  showWindow: () => ipcRenderer.invoke('desktop:show-window'),
  onSystemShutdown: (callback) => {
    const handler = (_event, isoTime) => callback(isoTime);
    ipcRenderer.on('desktop:system-shutdown', handler);
    return () => ipcRenderer.removeListener('desktop:system-shutdown', handler);
  },
  getUpdateConfig: () => ipcRenderer.invoke('desktop:get-update-config'),
  setUpdateUrl: (feedUrl) => ipcRenderer.invoke('desktop:set-update-url', feedUrl),
  checkForUpdates: () => ipcRenderer.invoke('desktop:check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('desktop:download-update'),
  installUpdate: () => ipcRenderer.invoke('desktop:install-update'),
  onUpdateStatus: (callback) => {
    const handler = (_event, payload) => callback(payload);
    ipcRenderer.on('desktop:update-status', handler);
    return () => ipcRenderer.removeListener('desktop:update-status', handler);
  },
});
