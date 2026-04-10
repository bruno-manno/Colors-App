import type { Color } from '../types/color';
import type { ColorSource } from './colorSources/ColorSource';

export interface BestColorMatch {
  sourceColor: Color;
  matchedColor: Color;
  similarity: number;
}

export class ColorComparisonService {
  compare(c1: Color, c2: Color): number {
    const distance = Math.sqrt(
      Math.pow(c1.r - c2.r, 2) + Math.pow(c1.g - c2.g, 2) + Math.pow(c1.b - c2.b, 2),
    );
    return 1 - distance / 441;
  }

  async findBestMatch(
    source: ColorSource,
    reference: ColorSource,
  ): Promise<BestColorMatch | null> {
    const sourceColors = await source.getColors();
    const referenceColors = await reference.getColors();

    let bestMatch: BestColorMatch | null = null;

    for (const sc of sourceColors) {
      for (const rc of referenceColors) {
        const similarity = this.compare(sc, rc);
        if (!bestMatch || similarity > bestMatch.similarity) {
          bestMatch = {
            sourceColor: sc,
            matchedColor: rc,
            similarity,
          };
        }
      }
    }

    return bestMatch;
  }
}
