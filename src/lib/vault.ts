import { db } from '../db/db';
import './desktop';
import type { WrappedKey } from '../db/db';

// Private tasks are encrypted with one random key. That key is only ever stored
// wrapped: once by the password, and optionally once by a secret that the
// device releases after Touch ID (the WebAuthn PRF extension, or the Mac app).

export interface PrivateTask {
  id: string;
  title: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  createdAt: number;
}

export const MIN_PASSWORD_LENGTH = 8;

const VAULT_ID = 'main';
const PBKDF2_ITERATIONS = 600_000;
const AES = { name: 'AES-GCM', length: 256 } as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const randomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length));

export const isEncryptionAvailable = () => Boolean(globalThis.crypto?.subtle);

async function keyFromPassword(password: string, salt: BufferSource, iterations: number) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material, AES, false, ['wrapKey', 'unwrapKey']
  );
}

async function keyFromDeviceSecret(secret: BufferSource) {
  const material = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: encoder.encode('to.do private tab') },
    material, AES, false, ['wrapKey', 'unwrapKey']
  );
}

async function wrap(key: CryptoKey, wrappingKey: CryptoKey): Promise<WrappedKey> {
  const iv = randomBytes(12);
  return { iv, data: await crypto.subtle.wrapKey('raw', key, wrappingKey, { name: 'AES-GCM', iv }) };
}

const unwrap = (wrapped: WrappedKey, wrappingKey: CryptoKey) =>
  crypto.subtle.unwrapKey(
    'raw', wrapped.data, wrappingKey, { name: 'AES-GCM', iv: wrapped.iv },
    AES, true, ['encrypt', 'decrypt']
  );

async function requireVault() {
  const vault = await db.vault.get(VAULT_ID);
  if (!vault) throw new Error('The private tab has not been set up yet.');
  return vault;
}

export async function getVaultStatus() {
  const vault = await db.vault.get(VAULT_ID);
  return { exists: Boolean(vault), touchId: Boolean(vault?.touchId) };
}

export async function createVault(password: string) {
  const key = await crypto.subtle.generateKey(AES, true, ['encrypt', 'decrypt']);
  const salt = randomBytes(16);
  const wrapped = await wrap(key, await keyFromPassword(password, salt, PBKDF2_ITERATIONS));
  // add() rejects if a vault already exists, so a second browser tab can't replace the key.
  await db.vault.add({ id: VAULT_ID, password: { salt, iterations: PBKDF2_ITERATIONS, wrapped } });
  return key;
}

export async function unlockWithPassword(password: string) {
  const { password: stored } = await requireVault();
  const wrappingKey = await keyFromPassword(password, stored.salt, stored.iterations);
  try {
    return await unwrap(stored.wrapped, wrappingKey);
  } catch {
    throw new Error('Wrong password.');
  }
}

export async function isTouchIdAvailable() {
  if (window.desktop) return window.desktop.touchIdAvailable();
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

async function askDeviceForSecret(credentialId: BufferSource, salt: BufferSource) {
  const credential = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: credentialId, transports: ['internal'] }],
      userVerification: 'required',
      extensions: { prf: { eval: { first: salt } } },
    },
  }) as PublicKeyCredential | null;
  return credential?.getClientExtensionResults().prf?.results?.first;
}

async function saveTouchId(key: CryptoKey, secret: BufferSource, device: { credentialId: ArrayBuffer; salt: BufferSource }) {
  const wrapped = await wrap(key, await keyFromDeviceSecret(secret));
  await db.vault.update(VAULT_ID, { touchId: { ...device, wrapped } });
}

export async function enableTouchId(key: CryptoKey) {
  if (window.desktop) {
    const secret = await window.desktop.createTouchIdSecret();
    if (!secret) throw new Error('Touch ID was not set up.');
    // The app keeps the secret itself, so there is no browser credential to remember.
    return saveTouchId(key, secret, { credentialId: new ArrayBuffer(0), salt: new Uint8Array() });
  }

  const salt = randomBytes(32);
  const credential = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'to.do' },
      user: { id: randomBytes(16), name: 'to.do private tab', displayName: 'to.do private tab' },
      challenge: randomBytes(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: {
        authenticatorAttachment: 'platform',
        residentKey: 'preferred',
        userVerification: 'required',
      },
      extensions: { prf: { eval: { first: salt } } },
    },
  }) as PublicKeyCredential | null;
  if (!credential) throw new Error('Touch ID was not set up.');

  const prf = credential.getClientExtensionResults().prf;
  // Some browsers only release the secret on a second prompt.
  const secret = prf?.results?.first
    ?? (prf?.enabled ? await askDeviceForSecret(credential.rawId, salt) : undefined);
  if (!secret) throw new Error("This browser can't unlock the private tab with Touch ID. Use your password instead.");

  await saveTouchId(key, secret, { credentialId: credential.rawId, salt });
}

export async function unlockWithTouchId() {
  const { touchId } = await requireVault();
  if (!touchId) throw new Error('Touch ID is not set up.');
  const secret = window.desktop
    ? await window.desktop.getTouchIdSecret()
    : await askDeviceForSecret(touchId.credentialId, touchId.salt);
  if (!secret) throw new Error('Touch ID did not unlock the private tab. Use your password instead.');
  return unwrap(touchId.wrapped, await keyFromDeviceSecret(secret));
}

export async function loadPrivateTasks(key: CryptoKey): Promise<PrivateTask[]> {
  const records = await db.privateTasks.toArray();
  return Promise.all(records.map(async ({ id, iv, data }) => {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode(id) }, key, data);
    return JSON.parse(decoder.decode(plain)) as PrivateTask;
  }));
}

export async function savePrivateTask(key: CryptoKey, task: PrivateTask) {
  const iv = randomBytes(12);
  const data = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(task.id) },
    key, encoder.encode(JSON.stringify(task))
  );
  await db.privateTasks.put({ id: task.id, iv, data });
}

export const deletePrivateTask = (id: string) => db.privateTasks.delete(id);
