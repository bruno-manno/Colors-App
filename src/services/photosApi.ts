import i18n from '../i18n';
import { getApiAuthHeaders } from '../config/apiAuth';
import { getApiBaseUrl } from '../config/env';

export interface PhotoCaptureInput {
  username: string;
  name: string;
  description: string;
  tags: string[];
  mimeType: string;
  imageBase64: string;
  sampledHex?: string | null;
}

export interface PhotoCaptureCreated {
  id: number;
  username: string;
  name: string;
  description: string | null;
  tags: string[];
  mimeType: string;
  sampledHex: string | null;
}

export type PhotosApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string };

function base(): string {
  return getApiBaseUrl();
}

async function parseJson(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function errorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === 'object' && 'error' in body) {
    const e = (body as { error?: unknown }).error;
    if (typeof e === 'string') return e;
  }
  return fallback;
}

export async function createPhotoCapture(
  input: PhotoCaptureInput,
): Promise<PhotosApiResult<PhotoCaptureCreated>> {
  try {
    const res = await fetch(`${base()}/photo-captures`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getApiAuthHeaders() },
      body: JSON.stringify({
        username: input.username.trim() || 'anonymous',
        name: input.name.trim(),
        description: input.description.trim(),
        tags: input.tags,
        mimeType: input.mimeType,
        imageBase64: input.imageBase64,
        sampledHex: input.sampledHex?.trim() || undefined,
      }),
    });
    const body = await parseJson(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: errorMessage(body, i18n.t('api.couldNotSavePhoto')),
      };
    }
    if (!body || typeof body !== 'object') {
      return { ok: false, status: res.status, message: i18n.t('api.invalidResponse') };
    }
    const o = body as Record<string, unknown>;
    if (
      typeof o.id !== 'number' ||
      typeof o.username !== 'string' ||
      typeof o.name !== 'string' ||
      !Array.isArray(o.tags) ||
      typeof o.mimeType !== 'string'
    ) {
      return { ok: false, status: res.status, message: i18n.t('api.invalidResponse') };
    }
    const data: PhotoCaptureCreated = {
      id: o.id,
      username: o.username,
      name: o.name,
      description: typeof o.description === 'string' ? o.description : null,
      tags: o.tags.filter((t): t is string => typeof t === 'string'),
      mimeType: o.mimeType,
      sampledHex: typeof o.sampledHex === 'string' ? o.sampledHex : null,
    };
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, message: i18n.t('api.networkError') };
  }
}
