// A sync code is 100 random bits, written without letters that look alike. It makes two
// things: the token that finds the copy on the server, and the key that locks it.
const LETTERS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const LENGTH = 20;

const encoder = new TextEncoder();

export const newCode = () => [...crypto.getRandomValues(new Uint8Array(LENGTH))].map(byte => LETTERS[byte % 32]).join('');

export const showCode = (code: string) => code.match(/.{1,4}/g)!.join('-');

export function readCode(typed: string) {
  const code = typed.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.length === LENGTH && [...code].every(letter => LETTERS.includes(letter)) ? code : null;
}

export interface Lock { token: string; key: CryptoKey }

export async function lockFrom(code: string): Promise<Lock> {
  const secret = await crypto.subtle.importKey('raw', encoder.encode(code), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const made = (info: string) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: encoder.encode(info) });
  const token = new Uint8Array(await crypto.subtle.deriveBits(made('to.do sync token'), secret, 256));
  return {
    token: [...token].map(byte => byte.toString(16).padStart(2, '0')).join(''),
    key: await crypto.subtle.deriveKey(made('to.do sync key'), secret, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
  };
}

export function toBase64(data: BufferSource) {
  const bytes = ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data);
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
export const fromBase64 = (text: string) => Uint8Array.from(atob(text), letter => letter.charCodeAt(0));

const through = (data: Uint8Array<ArrayBuffer>, step: CompressionStream | DecompressionStream) =>
  new Response(new Blob([data]).stream().pipeThrough(step)).arrayBuffer();

export async function lockUp(value: unknown, { key }: Lock) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const packed = await through(encoder.encode(JSON.stringify(value)), new CompressionStream('gzip'));
  const locked = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, packed));
  const all = new Uint8Array(iv.length + locked.length);
  all.set(iv);
  all.set(locked, iv.length);
  return toBase64(all);
}

export async function open<T>(text: string, { key }: Lock): Promise<T> {
  const all = fromBase64(text);
  const packed = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, key, all.slice(12));
  return JSON.parse(new TextDecoder().decode(await through(new Uint8Array(packed), new DecompressionStream('gzip'))));
}
