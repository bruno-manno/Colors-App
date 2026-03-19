import { CameraView } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../navigation/types';
import { useCameraPermission } from '../hooks/useCameraPermissions';
import { takePhoto } from '../services/cameraService';

type Props = NativeStackScreenProps<RootStackParamList, 'Camera'>;

export function CameraScreen({ navigation }: Props) {
  const cameraRef = useRef<CameraView>(null);
  const { granted, requestPermission } = useCameraPermission();
  const [capturing, setCapturing] = useState(false);

  const onCapture = async () => {
    if (!granted || capturing) return;
    setCapturing(true);
    try {
      const photo = await takePhoto(cameraRef);
      navigation.navigate('Analysis', {
        uri: photo.uri,
        width: photo.width,
        height: photo.height,
      });
    } finally {
      setCapturing(false);
    }
  };

  if (!granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionTitle}>Camera permission needed</Text>
        <Pressable onPress={requestPermission} style={styles.permissionButton}>
          <Text style={styles.permissionButtonText}>Grant permission</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView ref={cameraRef} style={styles.camera} facing="back" />
      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          onPress={onCapture}
          disabled={capturing}
          style={({ pressed }) => [
            styles.captureButton,
            pressed && !capturing ? styles.captureButtonPressed : null,
            capturing ? styles.captureButtonDisabled : null,
          ]}
        >
          {capturing ? <ActivityIndicator /> : <Text style={styles.captureText}>Capture</Text>}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  camera: { flex: 1 },
  controls: {
    padding: 16,
    backgroundColor: '#000',
  },
  captureButton: {
    height: 48,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureButtonPressed: {
    opacity: 0.85,
  },
  captureButtonDisabled: {
    opacity: 0.6,
  },
  captureText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000',
  },
  permissionContainer: { flex: 1, padding: 24, justifyContent: 'center' },
  permissionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 12 },
  permissionButton: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionButtonText: { color: '#fff', fontWeight: '600' },
});

