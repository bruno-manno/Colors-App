import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ColorSwatch } from '../components/ColorSwatch';
import type { RootStackParamList } from '../navigation/types';
import { rgbDistance } from '../utils/colorDistance';
import { rgbToLab } from '../utils/colorSpaces';
import { deltaE76 } from '../utils/deltaE';

type Props = NativeStackScreenProps<RootStackParamList, 'Comparison'>;

export function ComparisonScreen({ route, navigation }: Props) {
  const { a, b } = route.params;
  const rgbDistanceValue = rgbDistance(a, b);
  const deltaEValue = deltaE76(rgbToLab(a), rgbToLab(b));

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <ColorSwatch label="A" color={a} />
        <ColorSwatch label="B" color={b} />

        <View style={styles.divider} />

        <Text style={styles.distanceLabel}>RGB distance</Text>
        <Text style={styles.distanceValue}>{rgbDistanceValue.toFixed(2)}</Text>
        <Text style={styles.metricHint}>Euclidean distance in RGB space.</Text>

        <View style={styles.metricSpacer} />

        <Text style={styles.distanceLabel}>DeltaE76</Text>
        <Text style={styles.distanceValue}>{deltaEValue.toFixed(2)}</Text>
        <Text style={styles.metricHint}>Perceptual difference in LAB space (D65).</Text>
        <Text style={styles.hint}>Lower means more similar.</Text>

        <Pressable onPress={() => navigation.popToTop()} style={styles.backButton}>
          <Text style={styles.backButtonText}>Back to Camera</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0b0b0b', padding: 16, justifyContent: 'center' },
  card: {
    backgroundColor: '#111',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#222',
    gap: 6,
  },
  divider: { height: 1, backgroundColor: '#222', marginVertical: 12 },
  distanceLabel: { color: '#bbb', fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  distanceValue: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 4 },
  metricHint: { color: '#8f8f8f', fontSize: 11, marginTop: 2 },
  metricSpacer: { height: 10 },
  hint: { color: '#aaa', fontSize: 12, marginTop: 4 },
  backButton: {
    marginTop: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: { color: '#000', fontWeight: '800', fontSize: 16 },
});

