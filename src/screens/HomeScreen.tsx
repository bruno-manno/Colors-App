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
import { NAMED_PALETTE } from '../data/namedPalette';
import { hexToRgb, rgbToHex } from '../utils/color';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

const DEMO_A_INDEX = 1;
const DEMO_B_INDEX = 9;

export function HomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const startCameraFlow = () => {
    sessionService.reset();
    navigation.navigate('Camera', { target: 'A' });
  };

  const startInstantDemo = () => {
    const e1 = NAMED_PALETTE[DEMO_A_INDEX];
    const e2 = NAMED_PALETTE[DEMO_B_INDEX];
    const rgb1 = hexToRgb(e1.hex);
    const rgb2 = hexToRgb(e2.hex);
    if (!rgb1 || !rgb2) return;
    sessionService.reset();
    sessionService.setColor('A', { ...rgb1, hex: rgbToHex(rgb1) });
    sessionService.setColor('B', { ...rgb2, hex: rgbToHex(rgb2) });
    navigation.navigate('Comparison');
  };

  const startDemoPhotos = () => {
    const srcA = Image.resolveAssetSource(require('../../assets/demo/demo-a.png'));
    const srcB = Image.resolveAssetSource(require('../../assets/demo/demo-b.png'));
    if (!srcA?.uri || !srcB?.uri) {
      Alert.alert('Demo', 'Sample images are missing from the app bundle.');
      return;
    }
    const aw = Math.max(1, srcA.width ?? 1);
    const ah = Math.max(1, srcA.height ?? 1);
    const bw = Math.max(1, srcB.width ?? 1);
    const bh = Math.max(1, srcB.height ?? 1);
    sessionService.reset();
    sessionService.setImage('A', { uri: srcA.uri, width: aw, height: ah });
    navigation.navigate('Analysis', {
      uri: srcA.uri,
      width: aw,
      height: ah,
      target: 'A',
      demoAutoSample: true,
      demoNextUri: srcB.uri,
      demoNextWidth: bw,
      demoNextHeight: bh,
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
      sessionService.setImage('A', { uri: asset.uri, width: w, height: h });
      navigation.navigate('Analysis', {
        uri: asset.uri,
        width: w,
        height: h,
        target: 'A',
        continueWithGallery: true,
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
      <Text style={styles.subtitle}>Compare colors from photos or the built-in palette</Text>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={startCameraFlow}
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>Compare colors</Text>
        <Text style={styles.primarySub}>Camera — capture two photos</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void startGalleryFlow()}
        style={styles.secondaryButton}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Text style={styles.secondaryButtonText}>Choose from gallery</Text>
            <Text style={styles.secondarySub}>Pick two photos in a row</Text>
          </>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={startInstantDemo}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>Try instant demo</Text>
        <Text style={styles.secondarySub}>No camera — see a sample comparison</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={startDemoPhotos}
        style={styles.tertiaryButton}
      >
        <Text style={styles.tertiaryButtonText}>Try sample photos</Text>
        <Text style={styles.tertiarySub}>Bundled images, auto-sampled</Text>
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
  tertiaryButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 2,
  },
  tertiaryButtonText: { color: '#7eb8ff', fontSize: 15, fontWeight: '800' },
  tertiarySub: { color: '#666', fontSize: 11, fontWeight: '600' },
});
