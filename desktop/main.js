// The Mac and Windows app: a window around the same page the website serves, plus the
// things a browser can't do for it (updates, and on a Mac Touch ID in an unsigned app).
import { app, BrowserWindow, ipcMain, Menu, net, protocol, session, shell } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { keepForAlarms, registerAlarms } from './alarms.js'
import { registerTouchId } from './touch-id.js'
import { registerUpdates } from './update.js'

// Tasks are stored per address, so this one must never change.
const ORIGIN = 'app://todo'
const FILES = path.join(import.meta.dirname, 'app')
const WINDOWS = process.platform === 'win32'

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

function serveFiles() {
  protocol.handle('app', (request) => {
    const { host, pathname } = new URL(request.url)
    const file = path.join(FILES, pathname === '/' ? 'index.html' : decodeURIComponent(pathname))
    if (host !== 'todo' || !file.startsWith(FILES + path.sep)) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(file).href).catch(() => new Response(null, { status: 404 }))
  })
  // Google lets the list of fonts expire after a day; keep it, so the fonts also work offline.
  session.defaultSession.webRequest.onHeadersReceived({ urls: ['https://fonts.googleapis.com/*'] }, (details, done) => {
    const headers = Object.fromEntries(Object.entries(details.responseHeaders).filter(([name]) => !/^(cache-control|expires)$/i.test(name)))
    done({ responseHeaders: { ...headers, 'Cache-Control': 'max-age=31536000' } })
  })
}

const windowButtons = (light) => ({ color: '#00000000', symbolColor: light ? '#f2f2f2' : '#2d2d2d', height: 36 })

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 600,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 18, y: 13 },
    // Windows draws its buttons over the page, at the top right
    ...(WINDOWS && { titleBarOverlay: windowButtons(false) }),
    backgroundColor: '#f5f0e6',
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      backgroundThrottling: false, // the focus timer keeps time behind other windows
      autoplayPolicy: 'no-user-gesture-required' // a reminder rings even if nothing was clicked yet
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => {
    if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault()
  })
  keepForAlarms(win)
  win.loadURL(`${ORIGIN}/`)
}

// ties the window to its shortcut, so the taskbar shows one icon
if (WINDOWS) app.setAppUserModelId('io.github.obliviex.todo')

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.show()
  })
  app.whenReady().then(() => {
    // Windows needs no menu bar: copy, paste and undo work without one
    Menu.setApplicationMenu(WINDOWS ? null : Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]))
    if (WINDOWS) ipcMain.on('window:buttons', (e, light) => BrowserWindow.fromWebContents(e.sender)?.setTitleBarOverlay(windowButtons(light === true)))
    serveFiles()
    registerTouchId()
    registerUpdates()
    registerAlarms()
    createWindow()
    app.on('activate', () => {
      const [win] = BrowserWindow.getAllWindows()
      if (win) win.show()
      else createWindow()
    })
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}
