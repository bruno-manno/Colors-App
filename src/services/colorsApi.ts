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
    const res = await fetch(`${base()}/colors`);
    const body = await parseJson(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: errorMessage(body, 'Could not load colors'),
      };
    }
    if (!Array.isArray(body)) {
      return { ok: false, status: res.status, message: 'Invalid response from server' };
    }
    const data = body.filter(
      (row): row is DbColor =>
        row &&
        typeof row === 'object' &&
        typeof (row as DbColor).id === 'number' &&
        typeof (row as DbColor).name === 'string' &&
        typeof (row as DbColor).hex === 'string',
    );
    return { ok: true, data };
  } catch {
    return { ok: false, status: 0, message: 'Network error — is the API running?' };
  }
}

export async function createColor(input: {
  name: string;
  hex: string;
}): Promise<ColorsApiResult<DbColor>> {
  try {
    const res = await fetch(`${base()}/colors`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: input.name.trim(), hex: input.hex.trim() }),
    });
    const body = await parseJson(res);
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: errorMessage(body, res.status === 409 ? 'This color already exists' : 'Could not save color'),
      };
    }
    if (
      !body ||
      typeof body !== 'object' ||
      typeof (body as DbColor).id !== 'number' ||
      typeof (body as DbColor).name !== 'string' ||
      typeof (body as DbColor).hex !== 'string'
    ) {
      return { ok: false, status: res.status, message: 'Invalid response from server' };
    }
    return { ok: true, data: body as DbColor };
  } catch {
    return { ok: false, status: 0, message: 'Network error — is the API running?' };
  }
}

export async function deleteColor(id: number): Promise<ColorsApiResult<true>> {
  try {
    const res = await fetch(`${base()}/colors/${id}`, { method: 'DELETE' });
    if (res.status === 204) return { ok: true, data: true };
    const body = await parseJson(res);
    return {
      ok: false,
      status: res.status,
      message: errorMessage(body, 'Could not delete color'),
    };
  } catch {
    return { ok: false, status: 0, message: 'Network error — is the API running?' };
  }
}
