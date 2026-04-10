import type { DownscaledBitmap } from '../services/pixelSamplingService';
import type { Rgb } from '../types/color';
import { rgbToHex } from './color';

/** Quantize to 5 bits per channel (shift by 3). Pixels with alpha < 128 are skipped. */
export function getDominantRgb(bitmap: DownscaledBitmap): Rgb {
  const { width, height, rgba } = bitmap;
  const counts = new Map<number, { n: number; sr: number; sg: number; sb: number }>();

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3];
      if (a < 128) continue;
      const r = rgba[i];
      const g = rgba[i + 1];
      const b = rgba[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const cur = counts.get(key);
      if (cur) {
        cur.n += 1;
        cur.sr += r;
        cur.sg += g;
        cur.sb += b;
      } else {
        counts.set(key, { n: 1, sr: r, sg: g, sb: b });
      }
    }
  }

  let bestKey = -1;
  let bestN = 0;
  for (const [key, v] of counts) {
    if (v.n > bestN) {
      bestN = v.n;
      bestKey = key;
    }
  }

  if (bestKey < 0 || bestN === 0) {
    const i = 0;
    return { r: rgba[i], g: rgba[i + 1], b: rgba[i + 2] };
  }

  const v = counts.get(bestKey)!;
  return {
    r: Math.round(v.sr / v.n),
    g: Math.round(v.sg / v.n),
    b: Math.round(v.sb / v.n),
  };
}

export function getDominantHex(bitmap: DownscaledBitmap): string {
  return rgbToHex(getDominantRgb(bitmap));
}
