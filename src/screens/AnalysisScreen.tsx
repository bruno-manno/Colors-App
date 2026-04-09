import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import type { RootStackParamList } from '../navigation/types';
import { ImageTapSampler } from '../components/ImageTapSampler';
import type { ColorSample, Rgb } from '../types/color';
import { rgbToHex } from '../utils/color';
import { ColorSwatch } from '../components/ColorSwatch';
import { sessionService, type PhotoTarget } from '../services/sessionService';
import { type ColorUniformityResult } from '../utils/colorUniformity';
import { ColorInfoCard } from '../components/ColorInfoCard';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Analysis'>;

export function AnalysisScreen({ route, navigation }: Props) {
  const {
    uri,
    width,
    height,
    target,
    continueWithGallery,
    demoAutoSample,
    demoNextUri,
    demoNextWidth,
    demoNextHeight,
  } = route.params;
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  const [lastRgb, setLastRgb] = useState<Rgb | null>(null);
  const [a, setA] = useState<ColorSample | null>(sessionService.getSession().colorA ?? null);
  const [b, setB] = useState<ColorSample | null>(sessionService.getSession().colorB ?? null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [uniformity, setUniformity] = useState<ColorUniformityResult | null>(null);

  const nextTarget: PhotoTarget = target === 'A' ? 'B' : 'A';

  const advanceAfterSample = async () => {
    if (target === 'A' && demoNextUri != null && demoNextWidth != null && demoNextHeight != null) {
      navigation.navigate('Analysis', {
        uri: demoNextUri,
        width: Math.max(1, demoNextWidth),
        height: Math.max(1, demoNextHeight),
        target: 'B',
        demoAutoSample: true,
      });
      return;
    }

    if (target === 'A' && continueWithGallery) {
      try {
        const picked = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          quality: 1,
        });
        if (!picked.canceled && picked.assets[0]) {
          const asset = picked.assets[0];
          const w = Math.max(1, asset.width ?? 1);
          const h = Math.max(1, asset.height ?? 1);
          sessionService.setImage('B', { uri: asset.uri, width: w, height: h });
          navigation.navigate('Analysis', {
            uri: asset.uri,
            width: w,
            height: h,
            target: 'B',
          });
          return;
        }
      } catch {
        Alert.alert('Gallery', 'Could not open the photo library. You can use the camera for photo B instead.');
      }
      navigation.navigate('Camera', { target: 'B' });
      return;
    }

    if (target === 'A') {
      navigation.navigate('Camera', { target: 'B' });
      return;
    }

    navigation.navigate('Comparison');
  };

  const onSample = (rgb: Rgb, regionUniformity?: ColorUniformityResult) => {
    if (isConfirming) return;
    setIsConfirming(true);
    setLastRgb(rgb);
    setUniformity(regionUniformity ?? null);
    const sample: ColorSample = { ...rgb, hex: rgbToHex(rgb) };

    sessionService.setColor(target, sample);
    if (target === 'A') setA(sample);
    else setB(sample);

    setTimeout(() => {
      void advanceAfterSample();
    }, 450);
  };

  const currentColor = lastRgb ? ({ ...lastRgb, hex: rgbToHex(lastRgb) }) : null;
  const currentLabel = target === 'A' ? 'Photo A sample' : 'Photo B sample';

  let progressMessage = '';
  if (isConfirming) {
    if (target === 'A' && demoNextUri) progressMessage = 'Sampling demo photo B…';
    else if (target === 'A' && continueWithGallery) progressMessage = 'Opening gallery for photo B…';
    else if (target === 'A') progressMessage = 'Opening camera for photo B…';
    else progressMessage = 'Opening comparison…';
  }

  return (
    <View style={styles.container}>
      <View style={styles.imageArea}>
        <ImageTapSampler
          uri={uri}
          imageWidth={safeW}
          imageHeight={safeH}
          onSample={onSample}
          autoSampleCenterOnce={Boolean(demoAutoSample)}
        />
      </View>

      <View style={styles.bottomArea}>
        <Text style={styles.hint}>
          {demoAutoSample
            ? 'Sampling the center of this image for the demo…'
            : 'Tap the image to pick a color.'}
        </Text>
        <View style={styles.capturedRow}>
          <ColorSwatch label="A" color={a} />
          <ColorSwatch label="B" color={b} />
        </View>

        <ColorInfoCard label={currentLabel} color={currentColor} uniformity={uniformity} />

        <View style={styles.progressRow}>
          {isConfirming ? <ActivityIndicator /> : null}
          {isConfirming ? <Text style={styles.progressText}>{progressMessage}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  imageArea: { flex: 1 },
  hint: {
    color: '#888',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  bottomArea: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  capturedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  progressText: { color: '#999', fontSize: 12, fontWeight: '700', flex: 1 },
});
