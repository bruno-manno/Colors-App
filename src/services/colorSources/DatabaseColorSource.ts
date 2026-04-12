import type { Color } from '../../types/color';
import { DATABASE_COLORS } from '../../data/databaseColors';
import { listSavedColorsWithServer } from '../savedColorsService';
import type { ColorSource } from './ColorSource';

export class DatabaseColorSource implements ColorSource {
  async getColors(): Promise<Color[]> {
    const saved = await listSavedColorsWithServer();
    const local = saved.ok ? saved.items : [];
    return [...local, ...DATABASE_COLORS];
  }
}
