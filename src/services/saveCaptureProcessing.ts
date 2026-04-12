import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import { Image } from 'react-native';
import type { CapturedPhoto } from './cameraService';

/** Longer side cap (landscape: width, portrait: height). */
const MAX_OUTPUT_LONG_EDGE = 800;
const JPEG_COMPRESS = 0.4;

/** Whole JSON body must stay under this (bytes); leave headroom for other fields + base64 overhead. */
const MAX_JSON_PAYLOAD_BYTES = 1_048_576;
const JSON_FIELD_HEADROOM = 6144;
const MAX_BINARY_BEFORE_BASE64 = Math.max(
  50_000,
  Math.floor(((MAX_JSON_PAYLOAD_BYTES - JSON_FIELD_HEADROOM) * 3) / 4),
);

function buildResizeToMax800(width: number, height: number): ImageManipulator.Action | null {
  if (width >= height) {
    return width > MAX_OUTPUT_LONG_EDGE ? { resize: { width: MAX_OUTPUT_LONG_EDGE } } : null;
  }
  return height > MAX_OUTPUT_LONG_EDGE ? { resize: { height: MAX_OUTPUT_LONG_EDGE } } : null;
}

async function runManipulate(
  sourceUri: string,
  actions: ImageManipulator.Action[],
  compress: number,
): Promise<CapturedPhoto> {
  const result = await ImageManipulator.manipulateAsync(sourceUri, actions, {
    format: ImageManipulator.SaveFormat.JPEG,
    compress,
  });
  if (!result.uri || !result.width || !result.height) {
    throw new Error('Failed to process image');
  }
  return { uri: result.uri, width: result.width, height: result.height };
}

async function fileByteSize(uri: string): Promise<number> {
  const info = await FileSystem.getInfoAsync(uri);
  return info.exists ? info.size : 0;
}

/** Shrink until on-disk JPEG is under budget (so base64 + JSON stays under ~1MB). */
async function enforceByteBudget(photo: CapturedPhoto): Promise<CapturedPhoto> {
  let current = photo;
  let compress = JPEG_COMPRESS;

  for (let attempt = 0; attempt < 16; attempt++) {
    const size = await fileByteSize(current.uri);
    if (size <= MAX_BINARY_BEFORE_BASE64) return current;

    const { width: w, height: h } = current;
    const nextW = Math.max(180, Math.floor(w * 0.8));
    current = await runManipulate(current.uri, [{ resize: { width: nextW } }], compress);
    compress = Math.max(0.2, compress - 0.04);
  }

  const size = await fileByteSize(current.uri);
  if (size > MAX_BINARY_BEFORE_BASE64) {
    current = await runManipulate(
      current.uri,
      [{ resize: { width: 160 } }],
      0.2,
    );
  }
  return current;
}

/**
 * Crop overlay region (save camera), resize long edge ≤800px, JPEG 0.4, then byte budget.
 */
export async function processSaveCapture(
  sourceUri: string,
  crop: { originX: number; originY: number; width: number; height: number },
): Promise<CapturedPhoto> {
  const actions: ImageManipulator.Action[] = [{ crop }];
  const resize = buildResizeToMax800(crop.width, crop.height);
  if (resize) actions.push(resize);
  let out = await runManipulate(sourceUri, actions, JPEG_COMPRESS);
  out = await enforceByteBudget(out);
  return out;
}

async function probeDimensions(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(
      uri,
      (width, height) => resolve({ width, height }),
      (e) => reject(e),
    );
  });
}

/**
 * Full-frame path (e.g. Result → Save): resize long edge ≤800px, JPEG 0.4, byte budget.
 * Always returns a new JPEG uri suitable for upload.
 */
export async function prepareImageForUpload(uri: string): Promise<CapturedPhoto> {
  let w: number;
  let h: number;
  try {
    const dim = await probeDimensions(uri);
    w = dim.width;
    h = dim.height;
  } catch {
    w = MAX_OUTPUT_LONG_EDGE + 1;
    h = MAX_OUTPUT_LONG_EDGE + 1;
  }

  const resize = buildResizeToMax800(w, h);
  const actions: ImageManipulator.Action[] = resize
    ? [resize]
    : [{ resize: { width: Math.max(1, w) } }];

  let out = await runManipulate(uri, actions, JPEG_COMPRESS);
  out = await enforceByteBudget(out);
  return out;
}
