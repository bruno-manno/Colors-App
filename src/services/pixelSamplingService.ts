import * as ImageManipulator from 'expo-image-manipulator';
import { toByteArray } from 'base64-js';
import UPNG from 'upng-js';
import { clampInt } from '../utils/geometry';
import type { Rgb } from '../types/color';
import { computeColorUniformity, type ColorUniformityResult } from '../utils/colorUniformity';

export interface DownscaledBitmap {
  width: number;
  height: number;
  rgba: Uint8Array;
}

export interface RegionSamplingStats {
  /** Pixels in the sampled rectangle (may shrink near image edges). */
  totalPixels: number;
  /** Pixels kept per trimmed-mean step (same count for R/G/B at a given patch size). */
  keptPixels: number;
  trimmedPixels: number;
  patchWidth: number;
  patchHeight: number;
  /** Std dev of ΔE from each pixel to the patch mean (changes with location / texture). */
  patchSpreadDeltaE: number;
}

const DEFAULT_TRIM_RATIO = 0.1;

function srgbToLinear(byte: number): number {
  const c = byte / 255;
  if (c <= 0.04045) return c / 12.92;
  return Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgbByte(linear: number): number {
  const clamped = Math.min(1, Math.max(0, linear));
  const srgb =
    clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(Math.min(255, Math.max(0, srgb * 255)));
}

function trimmedMeanLinear(values: number[], trimRatio: number): { mean: number; kept: number } {
  if (values.length === 0) return { mean: 0, kept: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const trimPerSide = Math.floor(sorted.length * trimRatio);
  const start = Math.min(trimPerSide, sorted.length - 1);
  const end = Math.max(start + 1, sorted.length - trimPerSide);
  const kept = sorted.slice(start, end);
  const sum = kept.reduce((acc, n) => acc + n, 0);
  return { mean: sum / kept.length, kept: kept.length };
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  // In React Native, `atob` is not guaranteed to exist (Hermes/platform differences).
  // `base64-js` is small, reliable, and works across Expo/RN environments.
  const bytes = toByteArray(base64);
  // Ensure the return type is a true ArrayBuffer (not SharedArrayBuffer).
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function createDownscaledBitmap(
  uri: string,
  targetWidth: number = 256
): Promise<DownscaledBitmap> {
  // POC trade-off: we downscale once (fast) and sample from the smaller bitmap (approximate).
  const result = await ImageManipulator.manipulateAsync(
    uri,
    [{ resize: { width: targetWidth } }],
    { format: ImageManipulator.SaveFormat.PNG, base64: true }
  );

  if (!result.base64) throw new Error('Failed to generate downscaled bitmap');

  const pngBuffer = base64ToArrayBuffer(result.base64);
  const decoded = UPNG.decode(pngBuffer);
  const rgbaBuffers = UPNG.toRGBA8(decoded);
  const rgba = new Uint8Array(rgbaBuffers[0]);

  return { width: decoded.width, height: decoded.height, rgba };
}

export function sampleBitmapPixel(
  bitmap: DownscaledBitmap,
  x: number,
  y: number,
  areaSize: number = 7
): Rgb {
  const xx = clampInt(x, 0, bitmap.width - 1);
  const yy = clampInt(y, 0, bitmap.height - 1);

  const sampleSize = Math.max(1, Math.floor(areaSize));
  const radius = Math.floor(sampleSize / 2);

  const startX = Math.max(0, xx - radius);
  const endX = Math.min(bitmap.width - 1, xx + radius);
  const startY = Math.max(0, yy - radius);
  const endY = Math.min(bitmap.height - 1, yy + radius);

  let sumR = 0; // linear RGB
  let sumG = 0; // linear RGB
  let sumB = 0; // linear RGB
  let count = 0;

  for (let sy = startY; sy <= endY; sy += 1) {
    for (let sx = startX; sx <= endX; sx += 1) {
      const idx = (sy * bitmap.width + sx) * 4;
      sumR += srgbToLinear(bitmap.rgba[idx]);
      sumG += srgbToLinear(bitmap.rgba[idx + 1]);
      sumB += srgbToLinear(bitmap.rgba[idx + 2]);
      count += 1;
    }
  }

  if (count === 0) {
    const idx = (yy * bitmap.width + xx) * 4;
    return { r: bitmap.rgba[idx], g: bitmap.rgba[idx + 1], b: bitmap.rgba[idx + 2] };
  }

  const meanR = sumR / count;
  const meanG = sumG / count;
  const meanB = sumB / count;

  return {
    r: linearToSrgbByte(meanR),
    g: linearToSrgbByte(meanG),
    b: linearToSrgbByte(meanB),
  };
}

export function sampleBitmapRegion(
  bitmap: DownscaledBitmap,
  x: number,
  y: number,
  areaSize: number = 7,
  trimRatio: number = DEFAULT_TRIM_RATIO,
): {
  rgb: Rgb;
  uniformity: ColorUniformityResult;
  stats: RegionSamplingStats;
} {
  const xx = clampInt(x, 0, bitmap.width - 1);
  const yy = clampInt(y, 0, bitmap.height - 1);

  const sampleSize = Math.max(1, Math.floor(areaSize));
  const radius = Math.floor(sampleSize / 2);

  const startX = Math.max(0, xx - radius);
  const endX = Math.min(bitmap.width - 1, xx + radius);
  const startY = Math.max(0, yy - radius);
  const endY = Math.min(bitmap.height - 1, yy + radius);

  const linearR: number[] = [];
  const linearG: number[] = [];
  const linearB: number[] = [];

  const regionPixels: Rgb[] = [];

  for (let sy = startY; sy <= endY; sy += 1) {
    for (let sx = startX; sx <= endX; sx += 1) {
      const idx = (sy * bitmap.width + sx) * 4;
      const r = bitmap.rgba[idx];
      const g = bitmap.rgba[idx + 1];
      const b = bitmap.rgba[idx + 2];

      regionPixels.push({ r, g, b });
      linearR.push(srgbToLinear(r));
      linearG.push(srgbToLinear(g));
      linearB.push(srgbToLinear(b));
    }
  }

  const patchWidth = endX - startX + 1;
  const patchHeight = endY - startY + 1;
  const totalPixels = regionPixels.length;
  if (totalPixels === 0) {
    const idx = (yy * bitmap.width + xx) * 4;
    const r = bitmap.rgba[idx];
    const g = bitmap.rgba[idx + 1];
    const b = bitmap.rgba[idx + 2];
    const uniformity = computeColorUniformity([{ r, g, b }]);
    return {
      rgb: { r, g, b },
      uniformity,
      stats: {
        totalPixels: 1,
        keptPixels: 1,
        trimmedPixels: 0,
        patchWidth: 1,
        patchHeight: 1,
        patchSpreadDeltaE: uniformity.deltaE_variance,
      },
    };
  }

  const trim = Math.min(Math.max(trimRatio, 0), 0.4);
  const { mean: meanR, kept: keptR } = trimmedMeanLinear(linearR, trim);
  const { mean: meanG, kept: keptG } = trimmedMeanLinear(linearG, trim);
  const { mean: meanB, kept: keptB } = trimmedMeanLinear(linearB, trim);
  const keptPixels = Math.min(keptR, keptG, keptB);

  const rgb = {
    r: linearToSrgbByte(meanR),
    g: linearToSrgbByte(meanG),
    b: linearToSrgbByte(meanB),
  };

  const uniformity = computeColorUniformity(regionPixels);

  return {
    rgb,
    uniformity,
    stats: {
      totalPixels,
      keptPixels,
      trimmedPixels: Math.max(0, totalPixels - keptPixels),
      patchWidth,
      patchHeight,
      patchSpreadDeltaE: uniformity.deltaE_variance,
    },
  };
}
