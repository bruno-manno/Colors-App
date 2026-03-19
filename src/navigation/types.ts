import type { ColorSample } from '../types/color';

export type RootStackParamList = {
  Camera: undefined;
  // Pass original image dimensions so the preview can preserve aspect ratio without probing the image again.
  Analysis: { uri: string; width: number; height: number };
  Comparison: { a: ColorSample; b: ColorSample };
};

