import { clampInt } from './geometry';

export interface Size {
  width: number;
  height: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Half of relative expansion on each axis (plan: ~15–20% total margin → ~17.5% symmetric). */
export const DEFAULT_CAPTURE_MARGIN_EXPAND = 0.175;

const MIN_CROP = 32;

/**
 * Maps a rectangle in preview/layout coordinates to an integer crop in full-image pixels,
 * assuming the preview uses object-fit: cover (uniform scale, centered).
 */
export function previewRectToImageCrop(options: {
  view: Size;
  image: Size;
  frame: Rect;
  marginExpand?: number;
}): { originX: number; originY: number; width: number; height: number } {
  const { view, image, frame } = options;
  const expand = options.marginExpand ?? DEFAULT_CAPTURE_MARGIN_EXPAND;
  const Vw = view.width;
  const Vh = view.height;
  const Iw = image.width;
  const Ih = image.height;

  if (Vw <= 0 || Vh <= 0 || Iw <= 0 || Ih <= 0) {
    return { originX: 0, originY: 0, width: Math.max(1, Iw), height: Math.max(1, Ih) };
  }

  const minW = Math.min(MIN_CROP, Iw);
  const minH = Math.min(MIN_CROP, Ih);

  const scale = Math.max(Vw / Iw, Vh / Ih);
  const offsetX = (Vw - Iw * scale) / 2;
  const offsetY = (Vh - Ih * scale) / 2;

  const viewToImage = (vx: number, vy: number) => ({
    ix: (vx - offsetX) / scale,
    iy: (vy - offsetY) / scale,
  });

  const corners = [
    viewToImage(frame.x, frame.y),
    viewToImage(frame.x + frame.width, frame.y),
    viewToImage(frame.x, frame.y + frame.height),
    viewToImage(frame.x + frame.width, frame.y + frame.height),
  ];

  let ix0 = Math.min(...corners.map((c) => c.ix));
  let iy0 = Math.min(...corners.map((c) => c.iy));
  let ix1 = Math.max(...corners.map((c) => c.ix));
  let iy1 = Math.max(...corners.map((c) => c.iy));

  ix0 = Math.max(0, Math.min(ix0, Iw));
  iy0 = Math.max(0, Math.min(iy0, Ih));
  ix1 = Math.max(0, Math.min(ix1, Iw));
  iy1 = Math.max(0, Math.min(iy1, Ih));

  let w = Math.max(1, ix1 - ix0);
  let h = Math.max(1, iy1 - iy0);
  let cx = (ix0 + ix1) / 2;
  let cy = (iy0 + iy1) / 2;

  const factor = 1 + 2 * expand;
  w *= factor;
  h *= factor;
  ix0 = cx - w / 2;
  iy0 = cy - h / 2;

  ix0 = Math.max(0, Math.min(ix0, Iw - minW));
  iy0 = Math.max(0, Math.min(iy0, Ih - minH));
  let originX = clampInt(ix0, 0, Math.max(0, Iw - 1));
  let originY = clampInt(iy0, 0, Math.max(0, Ih - 1));
  let width = clampInt(Math.ceil(w), minW, Iw);
  let height = clampInt(Math.ceil(h), minH, Ih);

  if (originX + width > Iw) width = Iw - originX;
  if (originY + height > Ih) height = Ih - originY;
  width = Math.max(minW, width);
  height = Math.max(minH, height);
  if (originX + width > Iw) originX = Math.max(0, Iw - width);
  if (originY + height > Ih) originY = Math.max(0, Ih - height);

  return { originX, originY, width, height };
}
