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
  const url = `${base()}/photo-captures`;
  console.log('[photosApi.createPhotoCapture] enter', {
    url,
    usernameLen: input.username.trim().length,
    nameLen: input.name.trim().length,
    descriptionLen: input.description.trim().length,
    tagsCount: input.tags.length,
    mimeType: input.mimeType,
    imageBase64Len: input.imageBase64.length,
    sampledHex: input.sampledHex?.trim() || null,
  });
  try {
    let payload: string;
    try {
      payload = JSON.stringify({
        username: input.username.trim() || 'anonymous',
        name: input.name.trim(),
        description: input.description.trim(),
        tags: input.tags,
        mimeType: input.mimeType,
        imageBase64: input.imageBase64,
        sampledHex: input.sampledHex?.trim() || undefined,
      });
      console.log('[photosApi.createPhotoCapture] JSON.stringify ok', { payloadLen: payload.length });
    } catch (stringifyErr) {
      console.log('[photosApi.createPhotoCapture] JSON.stringify threw (request body not built)', stringifyErr);
      throw stringifyErr;
    }
    console.log('[photosApi.createPhotoCapture] before fetch');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getApiAuthHeaders() },
      body: payload,
    });
    console.log('[photosApi.createPhotoCapture] after fetch', {
      status: res.status,
      ok: res.ok,
      statusText: res.statusText,
    });
    const body = await parseJson(res);
    console.log('[photosApi.createPhotoCapture] after parseJson', {
      bodyType: body === null ? 'null' : typeof body,
      bodyKeys: body && typeof body === 'object' ? Object.keys(body as object) : [],
    });
    if (!res.ok) {
      const message = errorMessage(body, i18n.t('api.couldNotSavePhoto'));
      console.log('[photosApi.createPhotoCapture] branch: !res.ok — returning error', {
        status: res.status,
        message,
      });
      return {
        ok: false,
        status: res.status,
        message,
      };
    }
    if (!body || typeof body !== 'object') {
      console.log('[photosApi.createPhotoCapture] branch: invalid body shape after ok response');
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
      console.log('[photosApi.createPhotoCapture] branch: response schema validation failed', {
        idType: typeof o.id,
        usernameType: typeof o.username,
        nameType: typeof o.name,
        tagsIsArray: Array.isArray(o.tags),
        mimeTypeType: typeof o.mimeType,
      });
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
    console.log('[photosApi.createPhotoCapture] success', { id: data.id });
    return { ok: true, data };
  } catch (e) {
    console.log('[photosApi.createPhotoCapture] outer catch (fetch/network/parse failure)', e);
    return { ok: false, status: 0, message: i18n.t('api.networkError') };
  }
}
