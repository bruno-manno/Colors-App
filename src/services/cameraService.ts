import type { CameraView } from 'expo-camera';
import type { RefObject } from 'react';

export interface CapturedPhoto {
  uri: string;
  width: number;
  height: number;
}

export async function takePhoto(cameraRef: RefObject<CameraView | null>): Promise<CapturedPhoto> {
  const camera = cameraRef.current;
  if (!camera) {
    throw new Error('Camera not ready');
  }

  const photo = await camera.takePictureAsync({
    quality: 1,
    shutterSound: false,
    // POC: reduce latency by skipping extra processing when available.
    skipProcessing: true,
  });

  if (!photo?.uri || !photo.width || !photo.height) {
    throw new Error('Failed to capture photo');
  }

  return { uri: photo.uri, width: photo.width, height: photo.height };
}

