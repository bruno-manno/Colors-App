import { getApiAuthHeaders } from '../config/apiAuth';
import { getApiBaseUrl } from '../config/env';
import { getDeviceToken } from './deviceToken';

/** Default request timeout. Render free instances can take longer to wake; callers may raise it. */
export const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * `fetch` against the API base URL with auth headers and a hard timeout.
 * Rejects (like `fetch`) on network failure, timeout, or a missing base URL.
 */
export async function apiFetch(
  path: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const url = `${getApiBaseUrl()}${path}`;
  const deviceToken = await getDeviceToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      headers: {
        ...(init.headers as Record<string, string> | undefined),
        ...getApiAuthHeaders(),
        'X-Device-Token': deviceToken,
      },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'error' in body) {
    const e = (body as { error?: unknown }).error;
    if (typeof e === 'string') return e;
  }
  return fallback;
}
