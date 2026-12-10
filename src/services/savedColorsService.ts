import * as FileSystem from 'expo-file-system/legacy';
import i18n from '../i18n';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';
import { deleteServerColor, fetchColors, type DbColor } from './colorsApi';
import { createPhotoCapture, deleteServerPhotoCapture } from './photosApi';

export type SavedColorSource = 'color' | 'photo' | 'server';

export interface SavedColor extends Color {
  id: number;
  name: string;
  hex: string;
  createdAt: string;
  /** MySQL `colors.id` when this row is linked to or only exists on the server palette. */
  serverColorId?: number;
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

/**
 * Rows from the last read that this version could not validate (e.g. written by a newer app
 * version). They are hidden from the UI but written back untouched, so nothing is lost.
 */
let preservedUnknownRows: unknown[] = [];

/** Returns null if JSON is invalid or not an array (treat as unreadable store). */
function safeParse(raw: string): { valid: SavedColor[]; unknown: unknown[] } | null {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return null;
    const valid: SavedColor[] = [];
    const unknown: unknown[] = [];
    for (const row of data) {
      if (isValidRow(row)) valid.push(row);
      else unknown.push(row);
    }
    return { valid, unknown };
  } catch {
    return null;
  }
}

function isValidRow(row: unknown): row is SavedColor {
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
  const sc = row as SavedColor;
  const s = sc.source;
  if (s !== undefined && s !== 'color' && s !== 'photo') return false;
  if (s === 'photo' && typeof sc.photoLocalUri !== 'string') return false;
  if (!isOptionalString(sc.description)) return false;
  if (!isOptionalStringArray(sc.tags)) return false;
  if (!isOptionalString(sc.username)) return false;
  if (!isOptionalString(sc.photoLocalUri)) return false;
  if (!isOptionalString(sc.submittedAt)) return false;
  if (!isOptionalNumber(sc.serverCaptureId)) return false;
  if (!isOptionalNumber(sc.serverColorId)) return false;
  if (!isOptionalStringOrNull(sc.photoSampledHex)) return false;
  return true;
}

const STORE_TMP_FILE = `${STORE_FILE}.tmp`;

async function readAll(): Promise<ListSavedColorsResult> {
  try {
    let path = STORE_FILE;
    if (!(await FileSystem.getInfoAsync(STORE_FILE)).exists) {
      // A write interrupted between delete and move leaves only the temp file: recover it.
      if (!(await FileSystem.getInfoAsync(STORE_TMP_FILE)).exists) {
        preservedUnknownRows = [];
        return { ok: true, items: [] };
      }
      path = STORE_TMP_FILE;
    }
    const raw = await FileSystem.readAsStringAsync(path);
    const parsed = safeParse(raw);
    if (parsed === null) {
      return { ok: false, messageKey: 'savedColors.errors.corrupt' };
    }
    preservedUnknownRows = parsed.unknown;
    const items = parsed.valid.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return { ok: true, items };
  } catch {
    return { ok: false, messageKey: 'savedColors.errors.unreadable' };
  }
}

/** Write to a temp file first, then swap it in, so a crash never leaves a half-written store. */
async function writeAll(items: SavedColor[]): Promise<void> {
  const json = JSON.stringify([...items, ...preservedUnknownRows], null, 2);
  await FileSystem.writeAsStringAsync(STORE_TMP_FILE, json, {});
  await FileSystem.deleteAsync(STORE_FILE, { idempotent: true });
  await FileSystem.moveAsync({ from: STORE_TMP_FILE, to: STORE_FILE });
}

export async function listSavedColors(): Promise<ListSavedColorsResult> {
  return readAll();
}

/** Merge GET /colors rows that are not already represented on disk (by `serverColorId` or same hex). */
function mergeServerPaletteRows(local: SavedColor[], server: DbColor[]): SavedColor[] {
  const mirroredIds = new Set(
    local.filter((c) => c.serverColorId != null).map((c) => c.serverColorId as number),
  );
  const occupiedHex = new Set(
    local.filter((c) => c.source !== 'photo').map((c) => normalizeHex(c.hex).toUpperCase()),
  );
  const synthetics: SavedColor[] = [];
  for (const row of server) {
    if (mirroredIds.has(row.id)) continue;
    const hex = normalizeHex(row.hex);
    if (occupiedHex.has(hex.toUpperCase())) continue;
    const { r, g, b } = hexToRgb(hex);
    synthetics.push({
      id: -row.id,
      name: row.name,
      hex,
      r,
      g,
      b,
      createdAt: '1970-01-01T00:00:00.000Z',
      source: 'server',
      serverColorId: row.id,
    });
  }
  return [...local, ...synthetics].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

/**
 * On-device file plus rows from `GET /colors` that are not already mirrored locally.
 * If the server cannot be reached, returns local-only rows (`serverReachable: false`).
 */
export async function listSavedColorsWithServer(): Promise<
  | { ok: true; items: SavedColor[]; serverReachable: boolean }
  | { ok: false; messageKey: SavedColorsListErrorKey }
> {
  const read = await readAll();
  if (!read.ok) return { ok: false, messageKey: read.messageKey };
  const remote = await fetchColors();
  if (!remote.ok) {
    return { ok: true, items: read.items, serverReachable: false };
  }
  return {
    ok: true,
    items: mergeServerPaletteRows(read.items, remote.data),
    serverReachable: true,
  };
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
  /** When set, this row is already stored under `colors` on the API. */
  serverColorId?: number;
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
    serverColorId: input.serverColorId,
  };

  await writeAll([next, ...all]);
  return { ok: true, data: next };
}

/**
 * Remove a list row: server-only rows hit the API; on-disk rows remove the file and, when the row
 * is linked to the server, also `DELETE /colors/:id` or `DELETE /photo-captures/:id` first.
 */
export async function deleteSavedEntry(item: SavedColor): Promise<boolean> {
  if (item.source === 'server') {
    if (item.serverColorId == null) return false;
    return deleteServerColor(item.serverColorId);
  }

  const read = await readAll();
  if (!read.ok) return false;
  const victim = read.items.find((c) => c.id === item.id);
  if (!victim) return false;

  if (victim.serverColorId != null) {
    const apiOk = await deleteServerColor(victim.serverColorId);
    if (!apiOk) return false;
  }
  if (victim.serverCaptureId != null) {
    const apiOk = await deleteServerPhotoCapture(victim.serverCaptureId);
    if (!apiOk) return false;
  }

  const filtered = read.items.filter((c) => c.id !== item.id);
  if (victim.photoLocalUri) {
    try {
      await FileSystem.deleteAsync(victim.photoLocalUri, { idempotent: true });
    } catch {
      // ignore
    }
  }
  await writeAll(filtered);
  return true;
}
