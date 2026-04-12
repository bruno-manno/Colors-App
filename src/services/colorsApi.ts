import i18n from '../i18n';
import { getApiAuthHeaders } from '../config/apiAuth';
import { getApiBaseUrl } from '../config/env';

export interface DbColor {
  id: number;
  name: string;
  hex: string;
}

export type ColorsApiResult<T> =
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

export async function fetchColors(): Promise<ColorsApiResult<DbColor[]>> {
  try {
    const res = await fetch(`${base()}/colors`, {
      method: 'GET',
      headers: { ...getApiAuthHeaders() },
    });
    const body = await parseJson(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: errorMessage(body, i18n.t('api.couldNotLoadColors')),
      };
    }
    if (!Array.isArray(body)) {
      return { ok: false, status: res.status, message: i18n.t('api.invalidResponse') };
    }
    const rows: DbColor[] = [];
    for (const row of body) {
      if (
        row &&
        typeof row === 'object' &&
        typeof (row as DbColor).id === 'number' &&
        typeof (row as DbColor).name === 'string' &&
        typeof (row as DbColor).hex === 'string'
      ) {
        rows.push(row as DbColor);
      }
    }
    return { ok: true, data: rows };
  } catch {
    return { ok: false, status: 0, message: i18n.t('api.networkError') };
  }
}

export async function deleteServerColor(id: number): Promise<boolean> {
  if (!Number.isFinite(id) || id < 1) return false;
  try {
    const res = await fetch(`${base()}/colors/${id}`, {
      method: 'DELETE',
      headers: { ...getApiAuthHeaders() },
    });
    return res.ok || res.status === 404;
  } catch {
    return false;
  }
}

export async function createColor(input: {
  name: string;
  hex: string;
}): Promise<ColorsApiResult<DbColor>> {
  try {
    const res = await fetch(`${base()}/colors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getApiAuthHeaders() },
      body: JSON.stringify({ name: input.name.trim(), hex: input.hex.trim() }),
    });
    const body = await parseJson(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: errorMessage(
          body,
          res.status === 409
            ? i18n.t('api.colorAlreadyExists')
            : i18n.t('api.couldNotSaveColor'),
        ),
      };
    }
    if (
      !body ||
      typeof body !== 'object' ||
      typeof (body as DbColor).id !== 'number' ||
      typeof (body as DbColor).name !== 'string' ||
      typeof (body as DbColor).hex !== 'string'
    ) {
      return { ok: false, status: res.status, message: i18n.t('api.invalidResponse') };
    }
    return { ok: true, data: body as DbColor };
  } catch {
    return { ok: false, status: 0, message: i18n.t('api.networkError') };
  }
}
