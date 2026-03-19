import { useCameraPermissions } from 'expo-camera';

export function useCameraPermission() {
  const [permission, requestPermission] = useCameraPermissions();

  return {
    granted: Boolean(permission?.granted),
    canAskAgain: Boolean(permission?.canAskAgain),
    requestPermission,
  };
}

