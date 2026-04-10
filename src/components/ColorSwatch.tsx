import { StyleSheet, Text, View } from 'react-native';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';
import { theme } from '../utils/theme';

interface Props {
  label: string;
  color: Color | null;
}

export function ColorSwatch({ label, color }: Props) {
  const fill = color ? color.hex ?? rgbToHex(color) : '#222';
  return (
    <View style={styles.container}>
      <View style={[styles.swatch, { backgroundColor: fill }]} />
      <View style={styles.meta}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{color ? color.hex ?? rgbToHex(color) : '—'}</Text>
        <Text style={styles.subvalue}>
          {color ? `RGB(${color.r}, ${color.g}, ${color.b})` : 'Tap image to sample'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  swatch: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: '#333' },
  meta: { flex: 1 },
  label: { color: theme.softText, fontSize: 12, fontWeight: '700', letterSpacing: 0.4 },
  value: { color: theme.text, fontSize: 14, fontWeight: '700', marginTop: 2 },
  subvalue: { color: theme.muted, fontSize: 12, marginTop: 2 },
});

