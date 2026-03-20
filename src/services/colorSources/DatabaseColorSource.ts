import type { ColorSample } from '../../types/color';
import type { ColorSource } from './ColorSource';
import { rgbToHex } from '../../utils/color';

// Placeholder for future DB-backed color retrieval.
export class DatabaseColorSource implements ColorSource {
  getColors(): ColorSample[] {
    const refs = [
      { r: 244, g: 67, b: 54 },   // red-ish
      { r: 255, g: 193, b: 7 },   // amber
      { r: 76, g: 175, b: 80 },   // green
      { r: 33, g: 150, b: 243 },  // blue
      { r: 156, g: 39, b: 176 },  // purple
      { r: 121, g: 85, b: 72 },   // brown
      { r: 158, g: 158, b: 158 }, // neutral gray
      { r: 250, g: 250, b: 250 }, // near-white
      { r: 33, g: 33, b: 33 },    // near-black
    ];
    return refs.map((c) => ({ ...c, hex: rgbToHex(c) }));
  }
}

