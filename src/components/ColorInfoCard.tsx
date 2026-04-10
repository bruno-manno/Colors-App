import { StyleSheet, Text, View } from 'react-native';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';
import type { ColorUniformityResult } from '../utils/colorUniformity';
import { rgbToLab } from '../utils/colorSpaces';
import { theme } from '../utils/theme';

interface Props {
  label: string;
  color: Color | null;
  uniformity: ColorUniformityResult | null;
}

function uniformityLabel(deltaEVariance: number): string {
  if (deltaEVariance <= 1) return 'Excellent uniformity';
  if (deltaEVariance <= 2) return 'Slight variation';
  if (deltaEVariance <= 4) return 'Visible variation';
  return 'Poor uniformity';
}

export function ColorInfoCard({ label, color, uniformity }: Props) {
  const lab = color ? rgbToLab({ r: color.r, g: color.g, b: color.b }) : null;
  const hex = color ? color.hex ?? rgbToHex(color) : null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={[styles.swatch, { backgroundColor: color ? hex ?? '#222' : '#222' }]} />
        <View style={styles.headerText}>
          <Text style={styles.title}>{label}</Text>
          <Text style={styles.hex}>{hex ?? '—'}</Text>
        </View>
      </View>

      <View style={styles.valuesGrid}>
        <View style={styles.valueRow}>
          <Text style={styles.valueKey}>RGB</Text>
          <Text style={styles.valueVal}>
            {color ? `(${color.r}, ${color.g}, ${color.b})` : '—'}
          </Text>
        </View>
        <View style={styles.valueRow}>
          <Text style={styles.valueKey}>LAB</Text>
          <Text style={styles.valueVal}>
            {lab ? `(${lab.l.toFixed(1)}, ${lab.a.toFixed(1)}, ${lab.b.toFixed(1)})` : '—'}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.uniformityBlock}>
        <Text style={styles.uniformityKey}>DeltaE variation</Text>
        <Text style={styles.uniformityVal}>
          {uniformity ? uniformity.deltaE_variance.toFixed(2) : '—'}
        </Text>
        <Text style={styles.uniformityLabel}>
          {uniformity ? uniformityLabel(uniformity.deltaE_variance) : ''}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: theme.cardBg,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatch: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  headerText: { flex: 1 },
  title: { color: theme.softText, fontSize: 12, fontWeight: '800', letterSpacing: 0.3 },
  hex: { color: theme.text, fontSize: 18, fontWeight: '900', marginTop: 4 },
  valuesGrid: { gap: 8 },
  valueRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  valueKey: { color: theme.muted, fontSize: 12, fontWeight: '800' },
  valueVal: { color: theme.text, fontSize: 14, fontWeight: '800' },
  divider: { height: 1, backgroundColor: theme.cardBorder, marginVertical: 2 },
  uniformityBlock: { gap: 2 },
  uniformityKey: { color: theme.muted, fontSize: 12, fontWeight: '800' },
  uniformityVal: { color: theme.text, fontSize: 20, fontWeight: '900' },
  uniformityLabel: { color: theme.softText, fontSize: 12, fontWeight: '700', marginTop: 2 },
});

