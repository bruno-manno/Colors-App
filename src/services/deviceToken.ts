import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';

/**
 * Per-install secret sent as `X-Device-Token`. The server stores only its SHA-256 and scopes
 * every color / photo row to it, so one install cannot read or delete another's data.
 * Reinstalling the app creates a new identity.
 */
const FILENAME = 'device-token.txt';
const TOKEN_RE = /^[0-9a-f]{64}$/;

let cached: string | null = null;
let pending: Promise<string> | null = null;

function toHex(bytes: Uint8Array): string {
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

async function loadOrCreate(): Promise<string> {
  const dir = FileSystem.documentDirectory;
  const path = dir ? `${dir}${FILENAME}` : '';
  if (path) {
    try {
      const info = await FileSystem.getInfoAsync(path);
      if (info.exists) {
        const stored = (await FileSystem.readAsStringAsync(path)).trim().toLowerCase();
        if (TOKEN_RE.test(stored)) return stored;
      }
    } catch {
      // fall through and mint a new token
    }
  }
  const token = toHex(await Crypto.getRandomBytesAsync(32));
  if (path) {
    await FileSystem.writeAsStringAsync(path, token);
  }
  return token;
}

export async function getDeviceToken(): Promise<string> {
  if (cached) return cached;
  if (!pending) {
    pending = loadOrCreate()
      .then((token) => {
        cached = token;
        return token;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}
