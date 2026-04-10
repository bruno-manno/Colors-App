import type { Color } from '../types/color';

export type RootStackParamList = {
  Home: undefined;
  ColorList: undefined;
  Camera: { intent?: 'compare' | 'save' };
  ColorPicker: {
    uri: string;
    width: number;
    height: number;
  };
  DominantColor: {
    uri: string;
    width: number;
    height: number;
  };
  Result: {
    selectedColor: Color;
  };
  SavePhotoCapture: {
    uri: string;
    sampledHex?: string;
  };
};
