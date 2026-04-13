/**
 * Base URL for the colors API (no trailing slash).
 * Required: set `EXPO_PUBLIC_API_URL` in `.env` or in `eas.json` → `build.*.env`.
 */
export function getApiBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (!raw) {
    throw new Error(
      'EXPO_PUBLIC_API_URL is not set. Add it to .env or eas.json (e.g. EXPO_PUBLIC_API_URL=https://your-api.example.com).',
    );
  }
  return raw.replace(/\/$/, '');
}
