export type RootStackParamList = {
  Home: undefined;
  Camera: { target: 'A' | 'B' };
  Analysis: {
    uri: string;
    width: number;
    height: number;
    target: 'A' | 'B';
    /** After sampling A, open gallery for B instead of camera */
    continueWithGallery?: boolean;
    /** Sample center pixel once when bitmap is ready (demo photos) */
    demoAutoSample?: boolean;
    demoNextUri?: string;
    demoNextWidth?: number;
    demoNextHeight?: number;
  };
  Comparison: undefined;
};

