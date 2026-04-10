import type { Color } from '../types/color';

export type RootStackParamList = {
  Home: undefined;
  Camera: undefined;
  ColorPicker: {
    uri: string;
    width: number;
    height: number;
  };
  Result: {
    selectedColor: Color;
  };
};
