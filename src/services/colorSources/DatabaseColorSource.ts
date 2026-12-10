import type { Color } from '../../types/color';
import { DATABASE_COLORS } from '../../data/databaseColors';
import { listSavedColorsWithServer } from '../savedColorsService';
import type { ColorSource } from './ColorSource';

export class DatabaseColorSource implements ColorSource {
  async getColors(): Promise<Color[]> {
    const saved = await listSavedColorsWithServer();
    // Photo logs without a sampled color carry a placeholder grey hex: never match against them.
    const local = saved.ok
      ? saved.items.filter((c) => c.source !== 'photo' || c.photoSampledHex != null)
      : [];
    return [...local, ...DATABASE_COLORS];
  }
}
