// Installs to.do on Windows and uses it the way a person would. Run by .github/workflows/windows.yml.
//   node test-windows.js to.do-Setup.exe pictures            the app itself
//   node test-windows.js old-Setup.exe pictures 1.2.0        an older app, which has to update itself to that version
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const [setup, pictures] = process.argv.slice(2, 4).map((p) => path.resolve(p))
const updateTo = process.argv[4]
const exe = path.join(process.env.LOCALAPPDATA, 'Programs', 'to.do', 'to.do.exe')
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const powershell = (script) => execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim()
const version = () => powershell(`(Get-Item '${exe}').VersionInfo.ProductVersion`)
fs.mkdirSync(pictures, { recursive: true })

let failed = 0
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, more) }
async function until(what, test, seconds = 40) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(300)) {
    const value = await Promise.resolve().then(test).catch(() => null)
    if (value) return value
  }
  throw new Error(`waited ${seconds} s for ${what}`)
}

async function open() {
  spawn(exe, ['--remote-debugging-port=9222'], { detached: true, stdio: 'ignore' }).unref()
  const page = await until('the window', async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find((p) => p.url.startsWith('app://todo')))
  const socket = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject })
  const waiting = new Map()
  let id = 0
  socket.onmessage = ({ data }) => { const m = JSON.parse(data); waiting.get(m.id)?.(m) }
  const send = (method, params = {}) => new Promise((resolve) => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })) })
  const js = async (expression) => {
    const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true })
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text)
    return result.result.value
  }
  const click = (text) => until(`"${text}"`, () => js(`(() => { const b = [...document.querySelectorAll('button')].find((b) => !b.disabled && b.textContent.trim().startsWith(${JSON.stringify(text)})); b?.click(); return !!b })()`))
  await until('the page', () => js(`!!document.querySelector('.sidebar')`))
  return { send, js, click }
}
const running = () => powershell(`(Get-Process to.do -ErrorAction SilentlyContinue | Measure-Object).Count`) !== '0'
async function close() {
  powershell(`Get-Process to.do -ErrorAction SilentlyContinue | ForEach-Object { [void]$_.CloseMainWindow() }`)
  await until('the app to close', () => !running(), 15)
}
// the whole screen, because the page's own picture leaves out the window buttons
const picture = (name) => powershell(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing
  $s = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $b = New-Object Drawing.Bitmap $s.Width, $s.Height
  [Drawing.Graphics]::FromImage($b).CopyFromScreen($s.Location, [Drawing.Point]::Empty, $s.Size)
  $b.Save('${path.join(pictures, name)}.png')`)

console.log(powershell(`(Get-CimInstance Win32_OperatingSystem).Caption`), process.arch)
execFileSync(setup, ['/S'])
check('installs without asking for an administrator', fs.existsSync(exe), fs.existsSync(exe) ? version() : '')
const shortcuts = powershell(`Get-ChildItem ([Environment]::GetFolderPath('Desktop')), ([Environment]::GetFolderPath('Programs')) -Recurse -Filter to.do.lnk | ForEach-Object FullName`)
check('is on the desktop and in the Start menu', shortcuts.split('\n').length === 2)

let app = await open()
const task = `Water the plants ${Date.now() % 1000}`
await until('the task field', () => app.js(`(() => { const i = document.querySelector('input[placeholder^="Add a new task"]'); i?.focus(); return !!i })()`))
await app.send('Input.insertText', { text: task })
await app.click('Add')
const hasTask = () => app.js(`document.body.innerText.includes(${JSON.stringify(task)})`)
check('adds a task', await until('the task', hasTask))

if (!updateTo) {
  check('knows it is on Windows', await app.js('window.desktop.windows'))
  check('has no Touch ID', await app.js('window.desktop.touchIdAvailable()') === false)
  const update = await app.js('window.desktop.checkUpdate()')
  check('update check gets an answer', !update.error && update.version === null, JSON.stringify(update))
  const bar = await app.js(`(() => { const o = navigator.windowControlsOverlay, r = o.getTitlebarAreaRect(); return { on: o.visible, right: r.right, height: r.height, width: innerWidth,
    top: Math.min(...[...document.querySelectorAll('main button, main input, aside > *')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.right > r.right).map((b) => b.top)) } })()`)
  check('nothing sits under the window buttons', bar.on && bar.top >= bar.height, JSON.stringify(bar))
  check('nothing is cut off at the side', await app.js('document.documentElement.scrollWidth <= innerWidth'))
  picture('light')
  await app.click('Settings')
  await app.click('Midnight')
  await wait(600)
  picture('settings')
  check('settings open below the window buttons', await app.js(`document.querySelector('dialog[open]').getBoundingClientRect().top`) >= bar.height)
  await app.js(`document.querySelector('dialog[open]').close()`)
  await app.click('Timer')
  await wait(900)
  picture('timer')
  await app.click('Tasks')
  await wait(900)
  picture('dark')
  await app.click('Private')
  await wait(500)
  check('private tab opens', await app.js(`!!document.querySelector('input[type=password]')`))
  await app.click('Tasks')
  const later = (minutes) => app.js(`(() => { window.realNow ??= Date.now.bind(Date); const add = ${minutes} * 60000; Date.now = () => realNow() + add })()`)
  const ringing = () => app.js(`document.querySelector('.alarm-dialog[open]')?.innerText ?? ''`)
  const remind = async (title, when) => {
    await until('the task field', () => app.js(`(() => { const i = document.querySelector('input[placeholder^="Add a new task"]'); i?.focus(); return !!i })()`))
    await app.send('Input.insertText', { text: title })
    await app.click('Remind me')
    await app.click(when)
    await app.click('Add')
    await until('the task', () => app.js(`document.querySelector('.space-y-2').innerText.includes(${JSON.stringify(title)})`))
  }
  const windowShown = () => powershell(`(Get-Process to.do | Where-Object MainWindowHandle -ne 0 | Measure-Object).Count`) === '1'
  await remind('Call the dentist', 'In 10 minutes')
  await wait(1500)
  check('a reminder waits for its time', !await ringing())
  await later(10.1)
  check('then it rings', (await until('the alarm', ringing)).includes('Call the dentist'))
  await wait(700)
  picture('alarm')
  await app.click('Dismiss')
  await until('the alarm to stop', async () => !await ringing())
  await later(0)
  await remind('Pay the bill', 'In 1 hour')
  await wait(500)
  powershell(`Get-Process to.do | ForEach-Object { [void]$_.CloseMainWindow() }`)
  await wait(3000)
  check('closing the window keeps it running for the reminder', running() && !windowShown())
  await until('the page', () => app.js(`!!document.querySelector('.sidebar')`))
  await later(61)
  check('it rings and comes back', (await until('the alarm', ringing)).includes('Pay the bill') && await until('the window', windowShown))
  await app.click('Dismiss')
  await wait(1000)
  await app.click('Writing')
  await wait(900)
  picture('writing')
  await close()
  app = await open()
  check('keeps tasks and theme after closing', await until('the task', hasTask) && await app.js(`document.documentElement.style.colorScheme === 'dark'`))
  spawn(exe, { detached: true, stdio: 'ignore' }).unref()
  await wait(2500)
  check('opening it twice shows one window', powershell(`(Get-Process to.do | Where-Object MainWindowHandle -ne 0 | Measure-Object).Count`) === '1')
} else {
  const before = version()
  await app.click('Restart to update')
  await until('the new version', () => version().startsWith(updateTo), 120)
  await until('it to open again', running, 40)
  check('updates itself and opens again', true, `${before} -> ${version()}`)
  await wait(4000)
  await close()
  app = await open()
  check('keeps tasks after the update', await until('the task', hasTask))
  await wait(1500)
  const left = path.join(process.env.APPDATA, 'to.do', 'updates')
  check('clears the installer away', !fs.existsSync(left) || !fs.readdirSync(left).length)
}

await close()
execFileSync(path.join(path.dirname(exe), 'Uninstall to.do.exe'), ['/S'])
check('uninstalls', await until('the app to go', () => !fs.existsSync(exe)).catch(() => false))
process.exit(failed ? 1 : 0)
