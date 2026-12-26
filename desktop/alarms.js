// Reminders ring in the page, so the page has to stay around while one is waiting:
// closing the window then only hides it.
import { app, BrowserWindow, ipcMain, Menu, nativeImage, Tray } from 'electron'
import path from 'node:path'

const MAC = process.platform === 'darwin'
let waiting = false
let quitting = false
let tray

export function keepForAlarms(win) {
  win.on('close', (event) => {
    if (quitting || !waiting) return
    event.preventDefault()
    win.hide()
    win.reload() // starts fresh like a closed window would, so the private tab is locked
    if (MAC || tray) return
    // a Mac keeps the app in the Dock; on Windows this is the way back to it
    tray = new Tray(nativeImage.createFromPath(path.join(import.meta.dirname, 'icon-windows.png')).resize({ width: 32 }))
    tray.setToolTip('to.do is waiting for your next reminder')
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open to.do', click: () => win.show() }, { label: 'Quit', click: () => app.quit() }]))
    tray.on('click', () => win.show())
  })
  win.on('show', () => { tray?.destroy(); tray = undefined })
}

export function registerAlarms() {
  app.on('before-quit', () => { quitting = true })
  ipcMain.on('alarms:waiting', (_event, value) => { waiting = value === true })
  ipcMain.on('alarms:ring', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win || win.isFocused()) return
    // in front of other windows, but without taking the keyboard from them
    if (win.isMinimized()) win.restore()
    win.showInactive()
    win.moveTop()
    if (MAC) app.dock.bounce('critical')
    else {
      win.flashFrame(true)
      win.once('focus', () => win.flashFrame(false))
    }
  })
}
