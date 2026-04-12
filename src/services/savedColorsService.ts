import * as FileSystem from 'expo-file-system/legacy';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';

export interface SavedColor extends Color {
  id: number;
  name: string;
  hex: string;
  createdAt: string;
}

const STORE_FILE = `${FileSystem.documentDirectory ?? ''}saved-colors.json`;

function normalizeHex(input: string): string {
  const s = input.trim().toUpperCase();
  return s.startsWith('#') ? s : `#${s}`;
}

function safeParse(raw: string): SavedColor[] {
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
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
    return [];
  }
}

async function readAll(): Promise<SavedColor[]> {
  try {
    const info = await FileSystem.getInfoAsync(STORE_FILE);
    if (!info.exists) return [];
    const raw = await FileSystem.readAsStringAsync(STORE_FILE);
    const parsed = safeParse(raw);
    return parsed.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}

async function writeAll(items: SavedColor[]): Promise<void> {
  await FileSystem.writeAsStringAsync(STORE_FILE, JSON.stringify(items, null, 2), {});
}

export async function listSavedColors(): Promise<SavedColor[]> {
  return readAll();
}

export async function saveColor(input: {
  color: Color;
  name?: string;
}): Promise<{ ok: true; data: SavedColor } | { ok: false; message: string }> {
  const hex = normalizeHex(input.color.hex ?? rgbToHex(input.color));
  const r = Math.max(0, Math.min(255, Math.round(input.color.r)));
  const g = Math.max(0, Math.min(255, Math.round(input.color.g)));
  const b = Math.max(0, Math.min(255, Math.round(input.color.b)));

  const all = await readAll();
  const duplicate = all.find((item) => item.hex.toUpperCase() === hex.toUpperCase());
  if (duplicate) {
    return { ok: false, message: 'This color is already saved.' };
  }

  const next: SavedColor = {
    id: Date.now(),
    name: input.name?.trim() || `Color ${hex}`,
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
  const all = await readAll();
  const filtered = all.filter((c) => c.id !== id);
  if (filtered.length === all.length) return false;
  await writeAll(filtered);
  return true;
}
