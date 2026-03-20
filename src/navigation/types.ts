import type { ColorSample } from '../types/color';

export type RootStackParamList = {
  Home: undefined;
  Camera: { target: 'A' | 'B' };
  // Pass original image dimensions so the preview can preserve aspect ratio without probing the image again.
  Analysis: { uri: string; width: number; height: number; target: 'A' | 'B' };
  Comparison: undefined;
};

