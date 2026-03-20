import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RootStackParamList } from '../navigation/types';
import { rgbToLab } from '../utils/colorSpaces';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';
import { ImageColorSource } from '../services/colorSources/ImageColorSource';
import { DatabaseColorSource } from '../services/colorSources/DatabaseColorSource';
import { compareColorSources } from '../services/colorComparisonService';

type Props = NativeStackScreenProps<RootStackParamList, 'Comparison'>;

export function ComparisonScreen({ navigation }: Props) {
  const { colorA, colorB } = sessionService.getSession();
  const [referenceMode, setReferenceMode] = useState<'photoB' | 'database'>('photoB');

  if (!colorA || !colorB) {
    return (
      <View style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.metricHint}>Missing samples for A or B.</Text>
          <Pressable
            onPress={() => {
              sessionService.reset();
              navigation.navigate('Camera', { target: 'A' });
            }}
            style={styles.backButton}
          >
            <Text style={styles.backButtonText}>Start Capture</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const querySource = new ImageColorSource(colorA);
  const referenceSource =
    referenceMode === 'photoB' ? new ImageColorSource(colorB) : new DatabaseColorSource();
  const comparison = compareColorSources(querySource, referenceSource);
  const bestMatch = comparison.bestMatch;
  const hasBestMatch = Boolean(bestMatch);
  const topMatches = referenceMode === 'database' ? comparison.matches.slice(0, 3) : [];
  const referenceColor = bestMatch?.color ?? colorB;

  const rgbDistanceValue = bestMatch?.rgbDistance ?? 0;
  const deltaEValue = bestMatch?.deltaE76 ?? 0;

  const interpretation = deltaEValue <= 1 ? 'Imperceptible' : deltaEValue <= 2 ? 'Very small difference' : deltaEValue <= 5 ? 'Noticeable' : 'Significant difference';

  const aLab = rgbToLab(colorA);
  const bLab = rgbToLab(referenceColor);

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => setReferenceMode('photoB')}
            style={[
              styles.toggleChip,
              referenceMode === 'photoB' ? styles.toggleChipActive : null,
            ]}
          >
            <Text
              style={[
                styles.toggleChipText,
                referenceMode === 'photoB' ? styles.toggleChipTextActive : null,
              ]}
            >
              Photo B
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setReferenceMode('database')}
            style={[
              styles.toggleChip,
              referenceMode === 'database' ? styles.toggleChipActive : null,
            ]}
          >
            <Text
              style={[
                styles.toggleChipText,
                referenceMode === 'database' ? styles.toggleChipTextActive : null,
              ]}
            >
              Database
            </Text>
          </Pressable>
        </View>

        <View style={styles.swatchRow}>
          <View style={styles.column}>
            <View style={[styles.bigSwatch, { backgroundColor: colorA.hex }]} />
            <Text style={styles.columnTitle}>Color A</Text>
            <View style={styles.valuesBlock}>
              <Text style={styles.valueKey}>HEX</Text>
              <Text style={styles.valueVal}>{colorA.hex}</Text>
              <Text style={styles.valueKey}>RGB</Text>
              <Text style={styles.valueVal}>
                {`(${colorA.r}, ${colorA.g}, ${colorA.b})`}
              </Text>
              <Text style={styles.valueKey}>LAB</Text>
              <Text style={styles.valueVal}>
                {`(${aLab.l.toFixed(1)}, ${aLab.a.toFixed(1)}, ${aLab.b.toFixed(1)})`}
              </Text>
            </View>
          </View>

          <View style={styles.column}>
            <View style={[styles.bigSwatch, { backgroundColor: referenceColor.hex }]} />
            <Text style={styles.columnTitle}>
              {referenceMode === 'photoB'
                ? 'Color B'
                : hasBestMatch
                  ? 'Best database match'
                  : 'No database match'}
            </Text>
            <View style={styles.valuesBlock}>
              <Text style={styles.valueKey}>HEX</Text>
              <Text style={styles.valueVal}>{referenceColor.hex}</Text>
              <Text style={styles.valueKey}>RGB</Text>
              <Text style={styles.valueVal}>
                {`(${referenceColor.r}, ${referenceColor.g}, ${referenceColor.b})`}
              </Text>
              <Text style={styles.valueKey}>LAB</Text>
              <Text style={styles.valueVal}>
                {`(${bLab.l.toFixed(1)}, ${bLab.a.toFixed(1)}, ${bLab.b.toFixed(1)})`}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.metricsBlock}>
          <View style={styles.metricRow}>
            <Text style={styles.metricKey}>RGB Distance</Text>
            <Text style={styles.metricVal}>{rgbDistanceValue.toFixed(2)}</Text>
            <Text style={styles.metricHint}>Euclidean distance in RGB</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricKey}>DeltaE76</Text>
            <Text style={styles.metricVal}>{deltaEValue.toFixed(2)}</Text>
            <Text style={styles.metricHint}>Perceptual difference in LAB</Text>
          </View>
        </View>

        <View style={styles.interpretationBlock}>
          <Text style={styles.interpretationLabel}>Difference</Text>
          <Text style={styles.interpretationValue}>{interpretation}</Text>
        </View>

        {referenceMode === 'database' ? (
          <View style={styles.topMatchesBlock}>
            <Text style={styles.topMatchesTitle}>Top database matches</Text>
            {topMatches.length > 0 ? (
              topMatches.map((m, idx) => (
                <View key={`${m.color.hex}-${idx}`} style={styles.matchRow}>
                  <View style={[styles.matchSwatch, { backgroundColor: m.color.hex }]} />
                  <View style={styles.matchMeta}>
                    <Text style={styles.matchHex}>{m.color.hex}</Text>
                    <Text style={styles.matchDetail}>
                      {`RGB(${m.color.r}, ${m.color.g}, ${m.color.b})`}
                    </Text>
                  </View>
                  <View style={styles.matchMetrics}>
                    <Text style={styles.matchMetric}>{`ΔE ${m.deltaE76.toFixed(2)}`}</Text>
                    <Text style={styles.matchMetricSub}>{`RGB ${m.rgbDistance.toFixed(2)}`}</Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.matchEmpty}>No database matches.</Text>
            )}
          </View>
        ) : null}

        <Pressable
          onPress={() => {
            sessionService.reset();
            navigation.navigate('Home');
          }}
          style={styles.backButton}
        >
          <Text style={styles.backButtonText}>Back to Home</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.bg, padding: 16, justifyContent: 'center' },
  card: {
    backgroundColor: theme.cardBg,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    gap: 14,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  toggleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  toggleChipActive: {
    backgroundColor: '#fff',
    borderColor: '#fff',
  },
  toggleChipText: {
    color: '#ddd',
    fontSize: 12,
    fontWeight: '800',
  },
  toggleChipTextActive: {
    color: '#000',
  },
  swatchRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  column: { flex: 1, gap: 10 },
  bigSwatch: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  columnTitle: { color: '#bbb', fontSize: 13, fontWeight: '900', letterSpacing: 0.2 },
  valuesBlock: {
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 4,
  },
  valueKey: { color: '#8f8f8f', fontSize: 11, fontWeight: '800' },
  valueVal: { color: '#fff', fontSize: 12, fontWeight: '800' },
  divider: { height: 1, backgroundColor: '#222', marginVertical: 6 },
  metricsBlock: { gap: 10 },
  metricRow: {
    gap: 2,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  metricKey: { color: '#bbb', fontSize: 12, fontWeight: '800' },
  metricVal: { color: '#fff', fontSize: 26, fontWeight: '900', marginTop: 2 },
  metricHint: { color: '#8f8f8f', fontSize: 11, marginTop: 0 },
  interpretationBlock: {
    marginTop: 4,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    gap: 2,
  },
  interpretationLabel: { color: '#8f8f8f', fontSize: 11, fontWeight: '800' },
  interpretationValue: { color: '#fff', fontSize: 18, fontWeight: '900' },
  topMatchesBlock: {
    marginTop: 2,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    gap: 8,
  },
  topMatchesTitle: { color: '#bbb', fontSize: 12, fontWeight: '800' },
  matchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  matchSwatch: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  matchMeta: { flex: 1 },
  matchHex: { color: '#fff', fontSize: 12, fontWeight: '800' },
  matchDetail: { color: '#8f8f8f', fontSize: 11, marginTop: 1 },
  matchMetrics: { alignItems: 'flex-end' },
  matchMetric: { color: '#fff', fontSize: 12, fontWeight: '800' },
  matchMetricSub: { color: '#8f8f8f', fontSize: 11, marginTop: 1 },
  matchEmpty: { color: '#8f8f8f', fontSize: 12, fontWeight: '700' },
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

