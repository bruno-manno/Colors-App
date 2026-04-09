import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { RootStackParamList } from '../navigation/types';
import { rgbToLab } from '../utils/colorSpaces';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';
import { ImageColorSource } from '../services/colorSources/ImageColorSource';
import { DatabaseColorSource } from '../services/colorSources/DatabaseColorSource';
import {
  compareColorSources,
  compareTwoSamples,
  humanLabelFromDeltaE,
  approximateSimilarityPercent,
} from '../services/colorComparisonService';

type Props = NativeStackScreenProps<RootStackParamList, 'Comparison'>;

export function ComparisonScreen({ navigation }: Props) {
  const { colorA, colorB, imageA, imageB } = sessionService.getSession();
  const [referenceMode, setReferenceMode] = useState<'photoB' | 'database'>('photoB');

  if (!colorA || !colorB) {
    return (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.metricHint}>Pick two colors first (camera, gallery, or try demo).</Text>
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
      </ScrollView>
    );
  }

  const pairVsPhotoB = compareTwoSamples(colorA, colorB);

  const querySource = new ImageColorSource(colorA);
  const referenceSource =
    referenceMode === 'photoB' ? new ImageColorSource(colorB) : new DatabaseColorSource();
  const dbComparison = compareColorSources(querySource, referenceSource);
  const bestMatch = dbComparison.bestMatch;
  const hasBestMatch = Boolean(bestMatch);
  const topMatches = referenceMode === 'database' ? dbComparison.matches.slice(0, 5) : [];
  const referenceColor = referenceMode === 'photoB' ? colorB : (bestMatch?.color ?? colorB);

  const headlineDeltaE =
    referenceMode === 'photoB' ? pairVsPhotoB.deltaE76 : (bestMatch?.deltaE76 ?? 0);
  const headlineLabel =
    referenceMode === 'photoB'
      ? pairVsPhotoB.humanLabel
      : hasBestMatch
        ? humanLabelFromDeltaE(bestMatch!.deltaE76)
        : 'Different';
  const headlineSimilarity =
    referenceMode === 'photoB'
      ? pairVsPhotoB.similarityApprox
      : hasBestMatch
        ? approximateSimilarityPercent(bestMatch!.deltaE76)
        : 0;

  const rgbDistanceValue =
    referenceMode === 'photoB' ? pairVsPhotoB.rgbDistance : (bestMatch?.rgbDistance ?? 0);

  const aLab = rgbToLab(colorA);
  const bLab = rgbToLab(referenceColor);

  const subtitleB =
    referenceMode === 'photoB'
      ? 'Photo B'
      : hasBestMatch && referenceColor.name
        ? referenceColor.name
        : referenceMode === 'database' && hasBestMatch
          ? 'Closest palette match'
          : 'Color B';

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <Pressable
            onPress={() => setReferenceMode('photoB')}
            style={[styles.toggleChip, referenceMode === 'photoB' ? styles.toggleChipActive : null]}
          >
            <Text
              style={[
                styles.toggleChipText,
                referenceMode === 'photoB' ? styles.toggleChipTextActive : null,
              ]}
            >
              vs Photo B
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
              vs Palette
            </Text>
          </Pressable>
        </View>

        <View style={styles.headlineBlock}>
          <Text style={styles.headlineLabel}>{headlineLabel}</Text>
          <Text style={styles.headlineSub}>
            {`ΔE ${headlineDeltaE.toFixed(2)} · ~${headlineSimilarity}% similar`}
          </Text>
          <Text style={styles.headlineHint}>Similarity % is a simple visual guide, not a standard.</Text>
        </View>

        {(imageA?.uri || imageB?.uri) && referenceMode === 'photoB' ? (
          <View style={styles.thumbRow}>
            {imageA?.uri ? (
              <Image source={{ uri: imageA.uri }} style={styles.thumb} resizeMode="cover" />
            ) : (
              <View style={[styles.thumb, styles.thumbPlaceholder]} />
            )}
            <Text style={styles.thumbVs}>vs</Text>
            {imageB?.uri ? (
              <Image source={{ uri: imageB.uri }} style={styles.thumb} resizeMode="cover" />
            ) : (
              <View style={[styles.thumb, styles.thumbPlaceholder]} />
            )}
          </View>
        ) : null}

        <View style={styles.visualCompareRow}>
          <View style={[styles.visualSwatch, { backgroundColor: colorA.hex }]} />
          <View style={styles.visualDivider} />
          <View style={[styles.visualSwatch, { backgroundColor: referenceColor.hex }]} />
        </View>

        <View style={styles.swatchRow}>
          <View style={styles.column}>
            <View style={[styles.bigSwatch, { backgroundColor: colorA.hex }]} />
            <Text style={styles.columnTitle}>Color A</Text>
            <View style={styles.valuesBlock}>
              <Text style={styles.valueKey}>HEX</Text>
              <Text style={styles.valueVal}>{colorA.hex}</Text>
              <Text style={styles.valueKey}>RGB</Text>
              <Text style={styles.valueVal}>{`(${colorA.r}, ${colorA.g}, ${colorA.b})`}</Text>
              <Text style={styles.valueKey}>LAB</Text>
              <Text style={styles.valueVal}>
                {`(${aLab.l.toFixed(1)}, ${aLab.a.toFixed(1)}, ${aLab.b.toFixed(1)})`}
              </Text>
            </View>
          </View>

          <View style={styles.column}>
            <View style={[styles.bigSwatch, { backgroundColor: referenceColor.hex }]} />
            <Text style={styles.columnTitle}>{subtitleB}</Text>
            <View style={styles.valuesBlock}>
              <Text style={styles.valueKey}>HEX</Text>
              <Text style={styles.valueVal}>{referenceColor.hex}</Text>
              {referenceColor.name ? (
                <>
                  <Text style={styles.valueKey}>Name</Text>
                  <Text style={styles.valueVal}>{referenceColor.name}</Text>
                </>
              ) : null}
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
            <Text style={styles.metricKey}>RGB distance</Text>
            <Text style={styles.metricVal}>{rgbDistanceValue.toFixed(2)}</Text>
            <Text style={styles.metricHint}>Euclidean in sRGB (0–441)</Text>
          </View>
          <View style={styles.metricRow}>
            <Text style={styles.metricKey}>Delta E (CIE76)</Text>
            <Text style={styles.metricVal}>{headlineDeltaE.toFixed(2)}</Text>
            <Text style={styles.metricHint}>Perceptual difference in Lab</Text>
          </View>
        </View>

        {referenceMode === 'database' ? (
          <View style={styles.topMatchesBlock}>
            <Text style={styles.topMatchesTitle}>Closest palette colors</Text>
            {topMatches.length > 0 ? (
              topMatches.map((m, idx) => (
                <View key={`${m.color.hex}-${m.color.name ?? ''}-${idx}`} style={styles.matchRow}>
                  <View style={[styles.matchSwatch, { backgroundColor: m.color.hex }]} />
                  <View style={styles.matchMeta}>
                    <Text style={styles.matchName}>{m.color.name ?? 'Unnamed'}</Text>
                    <Text style={styles.matchHex}>{m.color.hex}</Text>
                    <Text style={styles.matchDetail}>
                      {`RGB(${m.color.r}, ${m.color.g}, ${m.color.b})`}
                    </Text>
                  </View>
                  <View style={styles.matchMetrics}>
                    <Text style={styles.matchMetric}>{`ΔE ${m.deltaE76.toFixed(2)}`}</Text>
                    <Text style={styles.matchMetricSub}>{humanLabelFromDeltaE(m.deltaE76)}</Text>
                  </View>
                </View>
              ))
            ) : (
              <Text style={styles.matchEmpty}>No palette matches.</Text>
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.bg },
  scrollContent: { padding: 16, paddingBottom: 32, flexGrow: 1, justifyContent: 'center' },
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
  headlineBlock: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    gap: 4,
  },
  headlineLabel: { color: '#fff', fontSize: 22, fontWeight: '900' },
  headlineSub: { color: '#cfcfcf', fontSize: 15, fontWeight: '700' },
  headlineHint: { color: '#8f8f8f', fontSize: 10, fontWeight: '600', marginTop: 4 },
  thumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  thumbPlaceholder: { backgroundColor: '#2a2a2a' },
  thumbVs: { color: '#888', fontWeight: '800', fontSize: 12 },
  visualCompareRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: 36,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  visualSwatch: { flex: 1 },
  visualDivider: { width: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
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
  metricVal: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 2 },
  metricHint: { color: '#8f8f8f', fontSize: 11, marginTop: 0 },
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
  matchName: { color: '#fff', fontSize: 13, fontWeight: '800' },
  matchHex: { color: '#cfcfcf', fontSize: 11, fontWeight: '700', marginTop: 1 },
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
