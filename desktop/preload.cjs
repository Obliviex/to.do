const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('desktop', {
  windows: process.platform === 'win32',
  setWindowButtons: (light) => ipcRenderer.send('window:buttons', light),
  setAlarms: (waiting) => ipcRenderer.send('alarms:waiting', waiting),
  ring: () => ipcRenderer.send('alarms:ring'),
  checkUpdate: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  openUpdate: () => ipcRenderer.invoke('update:manual'),
  onUpdateProgress: (callback) => {
    const listener = (_event, percent) => callback(percent)
    ipcRenderer.on('update:progress', listener)
    return () => ipcRenderer.removeListener('update:progress', listener)
  },
  touchIdAvailable: () => ipcRenderer.invoke('touch-id:available'),
  createTouchIdSecret: () => ipcRenderer.invoke('touch-id:create'),
  getTouchIdSecret: () => ipcRenderer.invoke('touch-id:get')
})
