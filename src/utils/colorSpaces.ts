import type { Rgb } from '../types/color';

export interface Xyz {
  x: number;
  y: number;
  z: number;
}

export interface Lab {
  l: number;
  a: number;
  b: number;
}

const REF_X = 95.047;
const REF_Y = 100.0;
const REF_Z = 108.883;

function srgbToLinear(channel: number): number {
  const c = channel / 255;
  if (c <= 0.04045) return c / 12.92;
  return Math.pow((c + 0.055) / 1.055, 2.4);
}

function fLab(t: number): number {
  const delta = 6 / 29;
  const delta3 = delta * delta * delta;
  if (t > delta3) return Math.cbrt(t);
  return t / (3 * delta * delta) + 4 / 29;
}

export function rgbToXyz(rgb: Rgb): Xyz {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) * 100;
  const y = (r * 0.2126729 + g * 0.7151522 + b * 0.072175) * 100;
  const z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) * 100;

  return { x, y, z };
}

export function xyzToLab(xyz: Xyz): Lab {
  const xr = xyz.x / REF_X;
  const yr = xyz.y / REF_Y;
  const zr = xyz.z / REF_Z;

  const fx = fLab(xr);
  const fy = fLab(yr);
  const fz = fLab(zr);

  const l = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const b = 200 * (fy - fz);

  return { l, a, b };
}

export function rgbToLab(rgb: Rgb): Lab {
  return xyzToLab(rgbToXyz(rgb));
}
