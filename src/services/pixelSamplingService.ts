import * as ImageManipulator from 'expo-image-manipulator';
import { toByteArray } from 'base64-js';
import UPNG from 'upng-js';
import { clampInt } from '../utils/geometry';
import type { Rgb } from '../types/color';

export interface DownscaledBitmap {
  width: number;
  height: number;
  rgba: Uint8Array;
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
  targetWidth: number = 96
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
  areaSize: number = 5
): Rgb {
  const xx = clampInt(x, 0, bitmap.width - 1);
  const yy = clampInt(y, 0, bitmap.height - 1);
  const sampleSize = Math.max(1, Math.floor(areaSize));
  const radius = Math.floor(sampleSize / 2);

  const startX = Math.max(0, xx - radius);
  const endX = Math.min(bitmap.width - 1, xx + radius);
  const startY = Math.max(0, yy - radius);
  const endY = Math.min(bitmap.height - 1, yy + radius);

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;

  for (let sy = startY; sy <= endY; sy += 1) {
    for (let sx = startX; sx <= endX; sx += 1) {
      const idx = (sy * bitmap.width + sx) * 4;
      sumR += bitmap.rgba[idx];
      sumG += bitmap.rgba[idx + 1];
      sumB += bitmap.rgba[idx + 2];
      count += 1;
    }
  }

  if (count === 0) {
    const idx = (yy * bitmap.width + xx) * 4;
    return { r: bitmap.rgba[idx], g: bitmap.rgba[idx + 1], b: bitmap.rgba[idx + 2] };
  }

  return {
    r: Math.round(sumR / count),
    g: Math.round(sumG / count),
    b: Math.round(sumB / count),
  };
}

