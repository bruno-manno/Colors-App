/**
 * Base URL for the colors API (no trailing slash).
 * Use your machine's LAN IP when testing on a physical device (not localhost).
 * Set in `.env` as EXPO_PUBLIC_API_URL=http://192.168.x.x:3000
 */
export function getApiBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (raw) return raw.replace(/\/$/, '');
  return 'http://127.0.0.1:3000';
}
