import type { Color } from '../../types/color';
import { DATABASE_COLORS } from '../../data/databaseColors';
import { listSavedColors } from '../savedColorsService';
import type { ColorSource } from './ColorSource';

export class DatabaseColorSource implements ColorSource {
  async getColors(): Promise<Color[]> {
    const saved = await listSavedColors();
    return [...saved, ...DATABASE_COLORS];
  }
}
