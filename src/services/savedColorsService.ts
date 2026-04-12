import * as FileSystem from 'expo-file-system/legacy';
import i18n from '../i18n';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';
import { createPhotoCapture } from './photosApi';

export type SavedColorSource = 'color' | 'photo';

export interface SavedColor extends Color {
  id: number;
  name: string;
  hex: string;
  createdAt: string;
  /** Plain palette save vs photo log (local mirror of capture). */
  source?: SavedColorSource;
  description?: string;
  tags?: string[];
  username?: string;
  /** Persisted JPEG for photo rows (pending submit or local thumbnail). */
  photoLocalUri?: string;
  serverCaptureId?: number;
  submittedAt?: string;
  /** Sampled color for photo rows; null if none was captured. */
  photoSampledHex?: string | null;
}

export type SavedColorsListErrorKey = 'savedColors.errors.corrupt' | 'savedColors.errors.unreadable';

export type SavedColorsSaveErrorKey =
  | SavedColorsListErrorKey
  | 'savedColors.errors.duplicate';

export type ListSavedColorsResult =
  | { ok: true; items: SavedColor[] }
  | { ok: false; messageKey: SavedColorsListErrorKey };

export type SaveColorResult =
  | { ok: true; data: SavedColor }
  | { ok: false; messageKey: SavedColorsSaveErrorKey };

const STORE_FILE = `${FileSystem.documentDirectory ?? ''}saved-colors.json`;

function normalizeHex(input: string): string {
  const s = input.trim().toUpperCase();
  const withHash = s.startsWith('#') ? s : `#${s}`;
  const body = withHash.slice(1);
  if (body.length === 3) {
    return `#${body[0]}${body[0]}${body[1]}${body[1]}${body[2]}${body[2]}`.toUpperCase();
  }
  if (body.length === 6) return withHash;
  return '#808080';
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = normalizeHex(hex).slice(1);
  const num = parseInt(h, 16);
  if (!Number.isFinite(num)) return { r: 128, g: 128, b: 128 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function isOptionalString(v: unknown): v is string | undefined {
  return v === undefined || typeof v === 'string';
}

function isOptionalStringOrNull(v: unknown): v is string | null | undefined {
  return v === undefined || v === null || typeof v === 'string';
}

function isOptionalStringArray(v: unknown): v is string[] | undefined {
  if (v === undefined) return true;
  return Array.isArray(v) && v.every((x) => typeof x === 'string');
}

function isOptionalNumber(v: unknown): v is number | undefined {
  return v === undefined || typeof v === 'number';
}

/** Returns null if JSON is invalid or not an array (treat as unreadable store). */
function safeParse(raw: string): SavedColor[] | null {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return null;
    return data.filter((row): row is SavedColor => {
      if (
        !row ||
        typeof row !== 'object' ||
        typeof (row as SavedColor).id !== 'number' ||
        typeof (row as SavedColor).name !== 'string' ||
        typeof (row as SavedColor).hex !== 'string' ||
        typeof (row as SavedColor).r !== 'number' ||
        typeof (row as SavedColor).g !== 'number' ||
        typeof (row as SavedColor).b !== 'number' ||
        typeof (row as SavedColor).createdAt !== 'string'
      ) {
        return false;
      }
      const s = (row as SavedColor).source;
      if (s !== undefined && s !== 'color' && s !== 'photo') return false;
      if (s === 'photo' && typeof (row as SavedColor).photoLocalUri !== 'string') return false;
      const sc = row as SavedColor;
      if (!isOptionalString(sc.description)) return false;
      if (!isOptionalStringArray(sc.tags)) return false;
      if (!isOptionalString(sc.username)) return false;
      if (!isOptionalString(sc.photoLocalUri)) return false;
      if (!isOptionalString(sc.submittedAt)) return false;
      if (!isOptionalNumber(sc.serverCaptureId)) return false;
      if (!isOptionalStringOrNull(sc.photoSampledHex)) return false;
      return true;
    });
  } catch {
    return null;
  }
}

async function readAll(): Promise<ListSavedColorsResult> {
  try {
    const info = await FileSystem.getInfoAsync(STORE_FILE);
    if (!info.exists) return { ok: true, items: [] };
    const raw = await FileSystem.readAsStringAsync(STORE_FILE);
    const parsed = safeParse(raw);
    if (parsed === null) {
      return { ok: false, messageKey: 'savedColors.errors.corrupt' };
    }
    const items = parsed.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return { ok: true, items };
  } catch {
    return { ok: false, messageKey: 'savedColors.errors.unreadable' };
  }
}

async function writeAll(items: SavedColor[]): Promise<void> {
  await FileSystem.writeAsStringAsync(STORE_FILE, JSON.stringify(items, null, 2), {});
}

export async function listSavedColors(): Promise<ListSavedColorsResult> {
  return readAll();
}

export type SavePhotoCaptureEntryResult =
  | { ok: true; data: SavedColor }
  | { ok: false; messageKey: SavedColorsListErrorKey };

const PHOTO_CAPTURE_DIR = 'saved-photo-captures/';

async function copyPreparedImageToStore(preparedImageUri: string, id: number): Promise<string | null> {
  const root = FileSystem.documentDirectory ?? '';
  if (!root) return null;
  const dir = `${root}${PHOTO_CAPTURE_DIR}`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const dest = `${dir}${id}.jpg`;
  try {
    await FileSystem.copyAsync({ from: preparedImageUri, to: dest });
    return dest;
  } catch {
    return null;
  }
}

/**
 * Append a photo-capture row (pending server submit or already linked to `serverCaptureId`).
 * Copies `preparedImageUri` into app documents so it survives temp file cleanup.
 */
export async function savePhotoCaptureEntry(input: {
  name: string;
  description: string;
  tags: string[];
  username: string;
  sampledHex: string | null;
  preparedImageUri: string;
  serverCaptureId?: number;
}): Promise<SavePhotoCaptureEntryResult> {
  const read = await readAll();
  if (!read.ok) return { ok: false, messageKey: read.messageKey };

  const sampled = input.sampledHex?.trim() ? normalizeHex(input.sampledHex) : null;
  const hex = sampled ?? '#808080';
  const { r, g, b } = hexToRgb(hex);
  const id = Date.now();
  const photoLocalUri = await copyPreparedImageToStore(input.preparedImageUri, id);
  if (!photoLocalUri) return { ok: false, messageKey: 'savedColors.errors.unreadable' };

  const desc = input.description.trim();
  const tags = input.tags.filter(Boolean);
  const row: SavedColor = {
    id,
    name: input.name.trim(),
    hex,
    r,
    g,
    b,
    createdAt: new Date().toISOString(),
    source: 'photo',
    description: desc ? desc : undefined,
    tags: tags.length ? tags : undefined,
    username: input.username.trim() || 'anonymous',
    photoLocalUri,
    serverCaptureId: input.serverCaptureId,
    submittedAt: input.serverCaptureId != null ? new Date().toISOString() : undefined,
    photoSampledHex: sampled,
  };

  await writeAll([row, ...read.items]);
  return { ok: true, data: row };
}

export async function submitPendingPhotoCapture(
  id: number,
): Promise<{ ok: true; serverCaptureId: number } | { ok: false; message: string }> {
  const read = await readAll();
  if (!read.ok) return { ok: false, message: i18n.t(read.messageKey) };

  const item = read.items.find((c) => c.id === id);
  if (!item || item.source !== 'photo' || item.serverCaptureId != null || !item.photoLocalUri) {
    return { ok: false, message: i18n.t('colorList.submitNotPending') };
  }

  let imageBase64: string;
  try {
    imageBase64 = await FileSystem.readAsStringAsync(item.photoLocalUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
  } catch {
    return { ok: false, message: i18n.t('savePhoto.alertReadBody') };
  }
  if (!imageBase64 || imageBase64.length < 32) {
    return { ok: false, message: i18n.t('savePhoto.alertReadEmpty') };
  }

  const res = await createPhotoCapture({
    username: (item.username ?? 'anonymous').trim() || 'anonymous',
    name: item.name,
    description: item.description ?? '',
    tags: item.tags ?? [],
    mimeType: 'image/jpeg',
    imageBase64,
    sampledHex: item.photoSampledHex ?? null,
  });

  if (!res.ok) {
    return { ok: false, message: res.message };
  }

  const next = read.items.map((c) =>
    c.id === id
      ? {
          ...c,
          serverCaptureId: res.data.id,
          submittedAt: new Date().toISOString(),
        }
      : c,
  );
  await writeAll(next);
  return { ok: true, serverCaptureId: res.data.id };
}

export async function saveColor(input: {
  color: Color;
  name?: string;
}): Promise<SaveColorResult> {
  const hex = normalizeHex(input.color.hex ?? rgbToHex(input.color));
  const r = Math.max(0, Math.min(255, Math.round(input.color.r)));
  const g = Math.max(0, Math.min(255, Math.round(input.color.g)));
  const b = Math.max(0, Math.min(255, Math.round(input.color.b)));

  const read = await readAll();
  if (!read.ok) return { ok: false, messageKey: read.messageKey };
  const all = read.items;
  const duplicate = all.find(
    (item) =>
      (item.source ?? 'color') === 'color' && item.hex.toUpperCase() === hex.toUpperCase(),
  );
  if (duplicate) {
    return { ok: false, messageKey: 'savedColors.errors.duplicate' };
  }

  const next: SavedColor = {
    id: Date.now(),
    name: input.name?.trim() || i18n.t('savedColors.defaultName', { hex }),
    hex,
    r,
    g,
    b,
    createdAt: new Date().toISOString(),
    source: 'color',
  };

  await writeAll([next, ...all]);
  return { ok: true, data: next };
}

export async function deleteSavedColor(id: number): Promise<boolean> {
  const read = await readAll();
  if (!read.ok) return false;
  const all = read.items;
  const victim = all.find((c) => c.id === id);
  const filtered = all.filter((c) => c.id !== id);
  if (filtered.length === all.length) return false;
  if (victim?.photoLocalUri) {
    try {
      await FileSystem.deleteAsync(victim.photoLocalUri, { idempotent: true });
    } catch {
      // ignore
    }
  }
  await writeAll(filtered);
  return true;
}
