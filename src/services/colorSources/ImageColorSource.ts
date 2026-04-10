import type { Color } from '../../types/color';
import type { ColorSource } from './ColorSource';

export class ImageColorSource implements ColorSource {
  constructor(private readonly color: Color) {}

  async getColors(): Promise<Color[]> {
    return [this.color];
  }
}
