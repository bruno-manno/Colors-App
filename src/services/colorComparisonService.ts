import type { Color } from '../types/color';
import { deltaE76 } from '../utils/deltaE';
import { rgbToLab } from '../utils/colorSpaces';
import type { ColorSource } from './colorSources/ColorSource';

/** Semantic key for ΔE bucket; translate with `comparison.labels.<key>`. */
export type DeltaELabelKey = 'veryClose' | 'close' | 'near' | 'distant';

export interface BestColorMatch {
  sourceColor: Color;
  matchedColor: Color;
  similarity: number;
  distance: number;
  label: DeltaELabelKey;
}

export type RankedColorMatch = BestColorMatch;

export class ColorComparisonService {
  compare(c1: Color, c2: Color): { similarity: number; distance: number; label: DeltaELabelKey } {
    const distance = deltaE76(rgbToLab(c1), rgbToLab(c2));
    const similarity = Math.max(0, 1 - distance / 100);
    return { similarity, distance, label: this.distanceLabel(distance) };
  }

  private distanceLabel(distance: number): DeltaELabelKey {
    if (distance <= 2) return 'veryClose';
    if (distance <= 6) return 'close';
    if (distance <= 12) return 'near';
    return 'distant';
  }

  async findBestMatch(
    source: ColorSource,
    reference: ColorSource,
  ): Promise<BestColorMatch | null> {
    const ranked = await this.findTopMatches(source, reference, 1);
    return ranked[0] ?? null;
  }

  async findTopMatches(
    source: ColorSource,
    reference: ColorSource,
    limit: number = 5,
  ): Promise<RankedColorMatch[]> {
    const sourceColors = await source.getColors();
    const referenceColors = await reference.getColors();
    if (sourceColors.length === 0 || referenceColors.length === 0) return [];

    const results: RankedColorMatch[] = [];
    for (const sc of sourceColors) {
      for (const rc of referenceColors) {
        const comparison = this.compare(sc, rc);
        results.push({
          sourceColor: sc,
          matchedColor: rc,
          similarity: comparison.similarity,
          distance: comparison.distance,
          label: comparison.label,
        });
      }
    }

    results.sort((a, b) => b.similarity - a.similarity);
    return results.slice(0, Math.max(1, limit));
  }
}
