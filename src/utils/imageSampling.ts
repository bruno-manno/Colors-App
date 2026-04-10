import { clampInt } from './geometry';

export function frameDimensionsForContain(
  frameW: number,
  frameH: number,
  imageW: number,
  imageH: number,
) {
  const iw = Math.max(1, imageW);
  const ih = Math.max(1, imageH);
  const scale = Math.min(frameW / iw, frameH / ih);
  const drawnW = iw * scale;
  const drawnH = ih * scale;
  const offsetX = (frameW - drawnW) / 2;
  const offsetY = (frameH - drawnH) / 2;
  return { scale, drawnW, drawnH, offsetX, offsetY };
}

/** Map touch (relative to frame) to bitmap pixel, or null if outside the letterboxed image. */
export function framePointToBitmapPixel(
  locationX: number,
  locationY: number,
  frameW: number,
  frameH: number,
  imageW: number,
  imageH: number,
  bitmapW: number,
  bitmapH: number,
): { bx: number; by: number } | null {
  const { drawnW, drawnH, offsetX, offsetY } = frameDimensionsForContain(
    frameW,
    frameH,
    imageW,
    imageH,
  );
  const inX = locationX - offsetX;
  const inY = locationY - offsetY;
  if (inX < 0 || inY < 0 || inX > drawnW || inY > drawnH) return null;
  const nx = inX / drawnW;
  const ny = inY / drawnH;
  const bx = clampInt(Math.floor(nx * bitmapW), 0, bitmapW - 1);
  const by = clampInt(Math.floor(ny * bitmapH), 0, bitmapH - 1);
  return { bx, by };
}

export function centerFramePoint(
  frameW: number,
  frameH: number,
  imageW: number,
  imageH: number,
): { x: number; y: number } {
  const { drawnW, drawnH, offsetX, offsetY } = frameDimensionsForContain(
    frameW,
    frameH,
    imageW,
    imageH,
  );
  return { x: offsetX + drawnW / 2, y: offsetY + drawnH / 2 };
}
