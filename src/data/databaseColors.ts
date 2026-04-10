import type { Color } from '../types/color';

/** Mock database for palette matching (swap for NAMED_PALETTE or API later). */
export const DATABASE_COLORS: Color[] = [
  { name: 'Red', hex: '#FF0000', r: 255, g: 0, b: 0 },
  { name: 'Green', hex: '#00FF00', r: 0, g: 255, b: 0 },
  { name: 'Blue', hex: '#0000FF', r: 0, g: 0, b: 255 },
  { name: 'Black', hex: '#000000', r: 0, g: 0, b: 0 },
  { name: 'White', hex: '#FFFFFF', r: 255, g: 255, b: 255 },
];
