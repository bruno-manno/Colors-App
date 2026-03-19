import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RootStackParamList } from '../navigation/types';
import { ImageTapSampler } from '../components/ImageTapSampler';
import type { ColorSample, Rgb } from '../types/color';
import { rgbToHex } from '../utils/color';
import { useSelectedColors } from '../hooks/useSelectedColors';
import { ColorSwatch } from '../components/ColorSwatch';

type Props = NativeStackScreenProps<RootStackParamList, 'Analysis'>;

export function AnalysisScreen({ route, navigation }: Props) {
  const { uri, width, height } = route.params;
  const [lastRgb, setLastRgb] = useState<Rgb | null>(null);
  const hex = lastRgb ? rgbToHex(lastRgb) : null;
  const { a, b, pushColor } = useSelectedColors();

  const onSample = (rgb: Rgb) => {
    setLastRgb(rgb);
    const sample: ColorSample = { ...rgb, hex: rgbToHex(rgb) };
    pushColor(sample);
  };

  const canCompare = Boolean(a && b);

  return (
    <View style={styles.container}>
      <ImageTapSampler uri={uri} imageWidth={width} imageHeight={height} onSample={onSample} />

      <View style={styles.panel}>
        <View style={styles.panelHeader}>
          <View style={[styles.lastSwatch, { backgroundColor: hex ?? '#222' }]} />
          <View style={styles.lastText}>
            <Text style={styles.lastHex}>{hex ?? 'Tap the image to sample'}</Text>
            {lastRgb ? <Text style={styles.lastRgb}>{`RGB(${lastRgb.r}, ${lastRgb.g}, ${lastRgb.b})`}</Text> : null}
          </View>
        </View>

        <ColorSwatch label="A" color={a} />
        <ColorSwatch label="B" color={b} />

        <Pressable
          onPress={() => {
            if (!a || !b) return;
            navigation.navigate('Comparison', { a, b });
          }}
          disabled={!canCompare}
          style={({ pressed }) => [
            styles.compareButton,
            !canCompare ? styles.compareButtonDisabled : null,
            pressed && canCompare ? styles.compareButtonPressed : null,
          ]}
        >
          <Text style={styles.compareButtonText}>Compare</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b0b0b' },
  panel: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    gap: 6,
  },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  lastSwatch: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#333' },
  lastText: { flex: 1 },
  lastHex: { color: '#fff', fontSize: 14, fontWeight: '700' },
  lastRgb: { color: '#bbb', fontSize: 12, marginTop: 2 },
  compareButton: {
    marginTop: 8,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  compareButtonDisabled: { opacity: 0.4 },
  compareButtonPressed: { opacity: 0.85 },
  compareButtonText: { color: '#000', fontWeight: '700', fontSize: 16 },
});

