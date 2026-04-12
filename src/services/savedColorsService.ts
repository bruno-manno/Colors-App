import * as FileSystem from 'expo-file-system/legacy';
import i18n from '../i18n';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';

export interface SavedColor extends Color {
  id: number;
  name: string;
  hex: string;
  createdAt: string;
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
  return s.startsWith('#') ? s : `#${s}`;
}

/** Returns null if JSON is invalid or not an array (treat as unreadable store). */
function safeParse(raw: string): SavedColor[] | null {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return null;
    return data.filter(
      (row): row is SavedColor =>
        Boolean(row) &&
        typeof row === 'object' &&
        typeof (row as SavedColor).id === 'number' &&
        typeof (row as SavedColor).name === 'string' &&
        typeof (row as SavedColor).hex === 'string' &&
        typeof (row as SavedColor).r === 'number' &&
        typeof (row as SavedColor).g === 'number' &&
        typeof (row as SavedColor).b === 'number' &&
        typeof (row as SavedColor).createdAt === 'string',
    );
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
  const duplicate = all.find((item) => item.hex.toUpperCase() === hex.toUpperCase());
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
  };

  await writeAll([next, ...all]);
  return { ok: true, data: next };
}

export async function deleteSavedColor(id: number): Promise<boolean> {
  const read = await readAll();
  if (!read.ok) return false;
  const all = read.items;
  const filtered = all.filter((c) => c.id !== id);
  if (filtered.length === all.length) return false;
  await writeAll(filtered);
  return true;
}
