import type { ColorSample } from '../../types/color';

export interface ColorSource {
  getColors(): ColorSample[];
}

