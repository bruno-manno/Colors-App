import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const startCameraFlow = () => {
    sessionService.reset();
    navigation.navigate('Camera', { intent: 'compare' });
  };

  const openSavedColors = () => {
    navigation.navigate('ColorList');
  };

  const openDemoPhoto = () => {
    const src = Image.resolveAssetSource(require('../../assets/demo/demo-a.png'));
    if (!src?.uri) {
      Alert.alert('Demo', 'Sample image is missing from the app bundle.');
      return;
    }
    const w = Math.max(1, src.width ?? 1);
    const h = Math.max(1, src.height ?? 1);
    sessionService.reset();
    sessionService.setCapturedPhoto({ uri: src.uri, width: w, height: h });
    navigation.navigate('ColorPicker', {
      uri: src.uri,
      width: w,
      height: h,
    });
  };

  const startGalleryFlow = async () => {
    setBusy(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Photos',
          'Photo access is needed to pick an image. You can enable it in system settings.',
        );
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      const w = Math.max(1, asset.width ?? 1);
      const h = Math.max(1, asset.height ?? 1);
      sessionService.reset();
      sessionService.setCapturedPhoto({ uri: asset.uri, width: w, height: h });
      navigation.navigate('ColorPicker', {
        uri: asset.uri,
        width: w,
        height: h,
      });
    } catch {
      Alert.alert('Gallery', 'Something went wrong opening your photos.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContent,
        { paddingTop: 24 + insets.top, paddingBottom: 24 + insets.bottom },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandMark} />
      <Text style={styles.title}>Aduro Colors</Text>
      <Text style={styles.subtitle}>Pick a color from one photo and match it to a palette</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="My saved colors"
        accessibilityHint="Opens your list of colors saved on this device"
        disabled={busy}
        onPress={openSavedColors}
        style={styles.tertiaryButton}
      >
        <Text style={styles.tertiaryButtonText}>My saved colors</Text>
        <Text style={styles.tertiarySub}>On-device list; optional server when you save or log captures</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Take a photo"
        accessibilityHint="Opens the camera to capture a photo and pick colors"
        disabled={busy}
        onPress={startCameraFlow}
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>Take a photo</Text>
        <Text style={styles.primarySub}>Camera — then drag the loupe to sample</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Choose from gallery"
        accessibilityHint="Pick an image to sample colors with the loupe"
        disabled={busy}
        onPress={() => void startGalleryFlow()}
        style={styles.secondaryButton}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Text style={styles.secondaryButtonText}>Choose from gallery</Text>
            <Text style={styles.secondarySub}>One image, then pick your color</Text>
          </>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Try demo photo"
        accessibilityHint="Uses a bundled sample image without using the camera"
        disabled={busy}
        onPress={openDemoPhoto}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>Try demo photo</Text>
        <Text style={styles.secondarySub}>Bundled image — no camera needed</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    backgroundColor: theme.bg,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
    marginBottom: 4,
  },
  title: {
    color: '#fff',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  subtitle: {
    color: '#a9a9a9',
    marginTop: 2,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  tertiaryButton: {
    marginTop: 8,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    width: '100%',
    maxWidth: 420,
    gap: 4,
  },
  tertiaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  tertiarySub: { color: '#888', fontSize: 12, fontWeight: '600' },
  primaryButton: {
    marginTop: 8,
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    width: '100%',
    maxWidth: 420,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
    gap: 4,
  },
  primaryButtonText: { color: '#000', fontSize: 17, fontWeight: '900' },
  primarySub: { color: '#444', fontSize: 12, fontWeight: '600' },
  secondaryButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    width: '100%',
    maxWidth: 420,
    gap: 4,
  },
  secondaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondarySub: { color: '#aaa', fontSize: 12, fontWeight: '600' },
});
