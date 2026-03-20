import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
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
  const { uri, width, height, target } = route.params;
  const [lastRgb, setLastRgb] = useState<Rgb | null>(null);
  const [a, setA] = useState<ColorSample | null>(sessionService.getSession().colorA ?? null);
  const [b, setB] = useState<ColorSample | null>(sessionService.getSession().colorB ?? null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [uniformity, setUniformity] = useState<ColorUniformityResult | null>(null);

  const nextTarget: PhotoTarget = target === 'A' ? 'B' : 'A';

  const onSample = (rgb: Rgb, regionUniformity?: ColorUniformityResult) => {
    if (isConfirming) return;
    setIsConfirming(true);
    setLastRgb(rgb);
    setUniformity(regionUniformity ?? null);
    const sample: ColorSample = { ...rgb, hex: rgbToHex(rgb) };

    sessionService.setColor(target, sample);
    if (target === 'A') setA(sample);
    else setB(sample);

    // Uniformity computed in the sampler for the same region.
    // (The callback signature allows us to capture it in-place.)
    // Demo-ready UX: immediately advance after the user selects a color.
    setTimeout(() => {
      if (target === 'A') navigation.navigate('Camera', { target: nextTarget });
      else navigation.navigate('Comparison');
    }, 450);
  };

  const currentColor = lastRgb ? ({ ...lastRgb, hex: rgbToHex(lastRgb) }) : null;
  const currentLabel = target === 'A' ? 'Photo A sample' : 'Photo B sample';

  return (
    <View style={styles.container}>
      <View style={styles.imageArea}>
        <ImageTapSampler uri={uri} imageWidth={width} imageHeight={height} onSample={onSample} />
      </View>

      <View style={styles.bottomArea}>
        <View style={styles.capturedRow}>
          <ColorSwatch label="A" color={a} />
          <ColorSwatch label="B" color={b} />
        </View>

        <ColorInfoCard label={currentLabel} color={currentColor} uniformity={uniformity} />

        <View style={styles.progressRow}>
          {isConfirming ? <ActivityIndicator /> : null}
          {isConfirming ? (
            <Text style={styles.progressText}>
              {target === 'A' ? 'Capturing photo B…' : 'Computing comparison…'}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg },
  imageArea: { flex: 1 },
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
  progressText: { color: '#999', fontSize: 12, fontWeight: '700' },
});

