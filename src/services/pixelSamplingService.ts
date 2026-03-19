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

export function sampleBitmapPixel(bitmap: DownscaledBitmap, x: number, y: number): Rgb {
  const xx = clampInt(x, 0, bitmap.width - 1);
  const yy = clampInt(y, 0, bitmap.height - 1);
  const idx = (yy * bitmap.width + xx) * 4;
  return { r: bitmap.rgba[idx], g: bitmap.rgba[idx + 1], b: bitmap.rgba[idx + 2] };
}

