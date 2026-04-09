import { useCameraPermissions } from 'expo-camera';

export function useCameraPermission() {
  const [permission, requestPermission] = useCameraPermissions();

  return {
    granted: Boolean(permission?.granted),
    // If still undetermined, prefer showing the in-app prompt (not Settings).
    canAskAgain: permission?.canAskAgain !== false,
    requestPermission,
  };
}

