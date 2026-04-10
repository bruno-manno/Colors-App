import type { Color } from '../../types/color';
import { DATABASE_COLORS } from '../../data/databaseColors';
import type { ColorSource } from './ColorSource';

export class DatabaseColorSource implements ColorSource {
  async getColors(): Promise<Color[]> {
    return [...DATABASE_COLORS];
  }
}
