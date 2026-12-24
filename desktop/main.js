// The Mac app: a window around the same page the website serves, plus the two
// things a browser can't do for it (updates, and Touch ID in an unsigned app).
import { app, BrowserWindow, Menu, net, protocol, session, shell } from 'electron'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerTouchId } from './touch-id.js'
import { registerUpdates } from './update.js'

// Tasks are stored per address, so this one must never change.
const ORIGIN = 'app://todo'
const FILES = path.join(import.meta.dirname, 'app')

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

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 600,
    titleBarStyle: 'hidden',
    trafficLightPosition: { x: 18, y: 13 },
    backgroundColor: '#f5f0e6',
    webPreferences: {
      preload: path.join(import.meta.dirname, 'preload.cjs'),
      backgroundThrottling: false // the focus timer keeps time behind other windows
    }
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => {
    if (!event.url.startsWith(`${ORIGIN}/`)) event.preventDefault()
  })
  win.loadURL(`${ORIGIN}/`)
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows()
    if (win?.isMinimized()) win.restore()
    win?.focus()
  })
  app.whenReady().then(() => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]))
    serveFiles()
    registerTouchId()
    registerUpdates()
    createWindow()
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow() })
  })
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
}
