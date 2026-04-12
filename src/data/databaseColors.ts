import colorNames from 'color-name';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';

function cssKeywordToLabel(key: string): string {
  const spaced = key.replace(/(dark|light|pale|deep|medium|hot|dim|mid)(?=[a-z])/gi, '$1 ');
  return spaced.replace(/\b\w/g, (c) => c.toUpperCase());
}

/** CSS named colors (~150) for local palette matching; saved colors are merged in `DatabaseColorSource`. */
export const DATABASE_COLORS: Color[] = Object.entries(colorNames).map(([key, rgb]) => {
  const [r, g, b] = rgb as [number, number, number];
  return {
    name: cssKeywordToLabel(key),
    hex: rgbToHex({ r, g, b }),
    r,
    g,
    b,
  };
});
