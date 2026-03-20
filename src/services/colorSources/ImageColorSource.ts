import type { ColorSample } from '../../types/color';
import type { ColorSource } from './ColorSource';

export class ImageColorSource implements ColorSource {
  constructor(private readonly color: ColorSample) {}

  getColors(): ColorSample[] {
    return [this.color];
  }
}

