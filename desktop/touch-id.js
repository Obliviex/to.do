// Browsers unlock the private tab through WebAuthn, which macOS only allows in
// apps registered with Apple. Here a random secret is kept encrypted with a key
// in the Mac's Keychain, and handed to the page after Touch ID.
import { app, ipcMain, safeStorage, systemPreferences } from 'electron'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'

const file = () => path.join(app.getPath('userData'), 'touch-id')

// null when Touch ID or the Keychain said no; the password still works then.
const afterTouchId = (reason, getSecret) => async () => {
  try {
    await systemPreferences.promptTouchID(reason)
    return await getSecret()
  } catch (err) {
    console.error('Touch ID:', err.message)
    return null
  }
}

export function registerTouchId() {
  ipcMain.handle('touch-id:available', () => process.platform === 'darwin' && systemPreferences.canPromptTouchID())
  if (process.platform !== 'darwin') return
  ipcMain.handle('touch-id:create', afterTouchId('turn on Touch ID for your private tab', async () => {
    const secret = randomBytes(32)
    await fs.writeFile(file(), await safeStorage.encryptStringAsync(secret.toString('base64')), { mode: 0o600 })
    return new Uint8Array(secret)
  }))
  ipcMain.handle('touch-id:get', afterTouchId('open your private tab', async () => {
    const { result } = await safeStorage.decryptStringAsync(await fs.readFile(file()))
    return new Uint8Array(Buffer.from(result, 'base64'))
  }))
}
