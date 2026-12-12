/**
 * Encryption helpers built on the browser's WebCrypto.
 *
 * At rest: each stored record is encrypted with AES-256-GCM. The key is created on the device as
 * non-extractable, so page scripts can use it but cannot read or export its bytes. It is kept in
 * IndexedDB next to the data, so this protects copies of the stored data (backups of the browser
 * profile, a raw file read) but not someone who can run code in this page on an unlocked phone.
 * The phone's own passcode-based encryption is the outer layer.
 *
 * Backups: encrypted with a key derived from your passphrase (PBKDF2-HMAC-SHA256, 600,000 iterations).
 */

export const PBKDF2_ITERATIONS = 600_000;

export interface Sealed {
  iv: Uint8Array;
  ct: ArrayBuffer;
}

const enc = new TextEncoder();
const dec = new TextDecoder();

export async function createDataKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function seal(key: CryptoKey, value: unknown): Promise<Sealed> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, enc.encode(JSON.stringify(value)) as BufferSource);
  return { iv, ct };
}

export async function open<T>(key: CryptoKey, sealed: Sealed): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.iv as BufferSource }, key, sealed.ct);
  return JSON.parse(dec.decode(pt)) as T;
}

export async function passphraseKey(passphrase: string, salt: Uint8Array, iterations = PBKDF2_ITERATIONS): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', enc.encode(passphrase.normalize('NFC')) as BufferSource, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export function toB64(bytes: Uint8Array | ArrayBuffer): string {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
}

export function fromB64(s: string): Uint8Array {
  const bin = atob(s);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

export interface BackupFile {
  format: 'sprout-and-stride-backup';
  version: 1;
  createdAt: string;
  kdf: { name: 'PBKDF2-SHA256'; iterations: number; salt: string };
  cipher: { name: 'AES-256-GCM'; iv: string };
  data: string;
}

export async function encryptBackup(payload: unknown, passphrase: string, iterations = PBKDF2_ITERATIONS): Promise<BackupFile> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await passphraseKey(passphrase, salt, iterations);
  const { iv, ct } = await seal(key, payload);
  return {
    format: 'sprout-and-stride-backup',
    version: 1,
    createdAt: new Date().toISOString(),
    kdf: { name: 'PBKDF2-SHA256', iterations, salt: toB64(salt) },
    cipher: { name: 'AES-256-GCM', iv: toB64(iv) },
    data: toB64(ct),
  };
}

export class WrongPassphraseError extends Error {
  constructor() {
    super('That passphrase does not open this backup.');
  }
}

export async function decryptBackup<T>(file: unknown, passphrase: string): Promise<T> {
  const f = file as Partial<BackupFile>;
  if (f?.format !== 'sprout-and-stride-backup' || f.version !== 1 || !f.kdf || !f.cipher || typeof f.data !== 'string') {
    throw new Error('This is not a Sprout & Stride backup file.');
  }
  const iterations = f.kdf.iterations;
  if (!Number.isInteger(iterations) || iterations < 100_000 || iterations > 10_000_000) throw new Error('This backup file is damaged.');
  const key = await passphraseKey(passphrase, fromB64(f.kdf.salt), iterations);
  try {
    const data = fromB64(f.data);
    return await open<T>(key, { iv: fromB64(f.cipher.iv), ct: data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer });
  } catch {
    throw new WrongPassphraseError();
  }
}
