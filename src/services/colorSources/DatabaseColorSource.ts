import type { ColorSample } from '../../types/color';
import { NAMED_PALETTE } from '../../data/namedPalette';
import { hexToRgb, rgbToHex } from '../../utils/color';
import type { ColorSource } from './ColorSource';

export class DatabaseColorSource implements ColorSource {
  getColors(): ColorSample[] {
    return NAMED_PALETTE.map((entry) => {
      const rgb = hexToRgb(entry.hex);
      if (!rgb) {
        return { r: 0, g: 0, b: 0, hex: '#000000', name: entry.name };
      }
      return {
        ...rgb,
        hex: rgbToHex(rgb),
        name: entry.name,
      };
    });
  }
}
