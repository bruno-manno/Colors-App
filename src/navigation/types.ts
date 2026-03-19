import type { ColorSample } from '../types/color';

export type RootStackParamList = {
  Camera: undefined;
  Analysis: { uri: string; width: number; height: number };
  Comparison: { a: ColorSample; b: ColorSample };
};

