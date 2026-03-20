import type { ColorSample } from '../types/color';
import type { ColorSource } from './colorSources/ColorSource';
import { rgbDistance } from '../utils/colorDistance';
import { rgbToLab } from '../utils/colorSpaces';
import { deltaE76 } from '../utils/deltaE';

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

