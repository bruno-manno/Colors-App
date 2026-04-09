import type { ColorSample } from '../types/color';
import type { ColorSource } from './colorSources/ColorSource';
import { rgbDistance } from '../utils/colorDistance';
import { rgbToLab } from '../utils/colorSpaces';
import { deltaE76 } from '../utils/deltaE';

/** Product-friendly bands (ΔE CIE76). Tune in one place. */
export function humanLabelFromDeltaE(dE: number): 'Very similar' | 'Similar' | 'Different' {
  if (dE <= 2) return 'Very similar';
  if (dE <= 10) return 'Similar';
  return 'Different';
}

/** Heuristic 0–100; lower ΔE → higher score. Not a standard colorimetric measure. */
export function approximateSimilarityPercent(deltaE: number, decay = 12): number {
  const raw = 100 * Math.exp(-deltaE / decay);
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export interface PairComparison {
  deltaE76: number;
  rgbDistance: number;
  humanLabel: ReturnType<typeof humanLabelFromDeltaE>;
  similarityApprox: number;
}

export function compareTwoSamples(a: ColorSample, b: ColorSample): PairComparison {
  const queryLab = rgbToLab(a);
  const refLab = rgbToLab(b);
  const dE = deltaE76(queryLab, refLab);
  const rgbD = rgbDistance(a, b);
  return {
    deltaE76: dE,
    rgbDistance: rgbD,
    humanLabel: humanLabelFromDeltaE(dE),
    similarityApprox: approximateSimilarityPercent(dE),
  };
}

export interface ColorMatch {
  color: ColorSample;
  rgbDistance: number;
  deltaE76: number;
}

export interface ColorComparisonResult {
  query: ColorSample | null;
  matches: ColorMatch[];
  bestMatch: ColorMatch | null;
}

export function compareColorSources(
  querySource: ColorSource,
  referenceSource: ColorSource,
): ColorComparisonResult {
  const [query] = querySource.getColors();
  const references = referenceSource.getColors();

  if (!query) {
    return { query: null, matches: [], bestMatch: null };
  }

  const queryLab = rgbToLab(query);

  const matches: ColorMatch[] = references
    .map((ref) => {
      const refLab = rgbToLab(ref);
      return {
        color: ref,
        rgbDistance: rgbDistance(query, ref),
        deltaE76: deltaE76(queryLab, refLab),
      };
    })
    .sort((a, b) => a.deltaE76 - b.deltaE76);

  return {
    query,
    matches,
    bestMatch: matches[0] ?? null,
  };
}

