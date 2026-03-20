import type { Lab } from './colorSpaces';
import { rgbToLab } from './colorSpaces';
import { deltaE76 } from './deltaE';
import type { Rgb } from '../types/color';

export interface ColorUniformityResult {
  meanColor: Lab;
  deltaE_variance: number;
}

function mean(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((acc, n) => acc + n, 0) / nums.length;
}

function stddev(nums: number[], meanValue: number): number {
  if (nums.length === 0) return 0;
  const variance = mean(nums.map((n) => (n - meanValue) ** 2));
  return Math.sqrt(variance);
}

export function computeColorUniformity(regionPixels: Rgb[]): ColorUniformityResult {
  // 1) Convert each pixel to LAB
  const labs = regionPixels.map((px) => rgbToLab(px));
  if (labs.length === 0) {
    return { meanColor: { l: 0, a: 0, b: 0 }, deltaE_variance: 0 };
  }

  // 2) Compute mean LAB
  const meanLab: Lab = {
    l: mean(labs.map((c) => c.l)),
    a: mean(labs.map((c) => c.a)),
    b: mean(labs.map((c) => c.b)),
  };

  // 3) DeltaE each pixel to mean LAB, then compute stddev
  const deltas = labs.map((lab) => deltaE76(lab, meanLab));
  const meanDelta = mean(deltas);
  const deltaE_stddev = stddev(deltas, meanDelta);

  return { meanColor: meanLab, deltaE_variance: deltaE_stddev };
}

