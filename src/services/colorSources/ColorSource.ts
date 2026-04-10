import type { Color } from '../../types/color';

export interface ColorSource {
  getColors(): Promise<Color[]>;
}
