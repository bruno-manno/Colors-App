import { NAMED_PALETTE } from '../data/namedPalette';
import type { Rgb } from '../types/color';
import { hexToRgb } from './color';
import { rgbDistance } from './colorDistance';

function rgbToHueDegrees(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d < 1e-6) return 0;
  let h = 0;
  if (max === rn) h = ((gn - bn) / d) % 6;
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return h;
}

function saturation(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  if (max === 0) return 0;
  return (max - min) / max;
}

function temperaturePrefix(rgb: Rgb): string {
  const { r, g, b } = rgb;
  const sat = saturation(r, g, b);
  if (sat < 0.12) return 'Soft';

  const h = rgbToHueDegrees(r, g, b);
  // Warm: reds, oranges, yellows, yellow-greens; magenta edge
  if ((h >= 0 && h <= 95) || h >= 300) return 'Warm';
  // Cool: cyan through blue to purple
  if (h >= 150 && h <= 270) return 'Cool';
  return 'Muted';
}

/** Closest named palette entry plus a coarse warm/cool-style prefix. */
export function suggestColorName(rgb: Rgb): string {
  let best: { name: string; dist: number } | null = null;
  for (const entry of NAMED_PALETTE) {
    const pr = hexToRgb(entry.hex);
    if (!pr) continue;
    const dist = rgbDistance(rgb, pr);
    if (!best || dist < best.dist) best = { name: entry.name, dist };
  }
  const base = best?.name ?? 'Custom';
  const prefix = temperaturePrefix(rgb);
  if (prefix === 'Soft' && base === 'White') return 'Soft White';
  if (prefix === 'Soft' && base === 'Black') return 'Soft Black';
  return `${prefix} ${base}`;
}
