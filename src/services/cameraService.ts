import type { CameraView } from 'expo-camera';
import type { RefObject } from 'react';

export interface CapturedPhoto {
  uri: string;
  width: number;
  height: number;
}

export async function takePhoto(
  cameraRef: RefObject<CameraView | null>,
  options?: { forSaveCapture?: boolean },
): Promise<CapturedPhoto> {
  const camera = cameraRef.current;
  if (!camera) {
    throw new Error('Camera not ready');
  }

  const forSave = options?.forSaveCapture === true;

  const photo = await camera.takePictureAsync({
    quality: 1,
    shutterSound: false,
    // Save path: processed picture aligns better with preview mapping for crop overlay.
    skipProcessing: forSave ? false : true,
  });

  if (!photo?.uri || !photo.width || !photo.height) {
    throw new Error('Failed to capture photo');
  }

  return { uri: photo.uri, width: photo.width, height: photo.height };
}

