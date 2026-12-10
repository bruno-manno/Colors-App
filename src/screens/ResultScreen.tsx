import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { translateDeltaELabel } from '../i18n/deltaELabel';
import type { RootStackParamList } from '../navigation/types';
import { sessionService } from '../services/sessionService';
import {
  ColorComparisonService,
  type BestColorMatch,
  type RankedColorMatch,
} from '../services/colorComparisonService';
import { DatabaseColorSource } from '../services/colorSources/DatabaseColorSource';
import { ImageColorSource } from '../services/colorSources/ImageColorSource';
import { saveColor } from '../services/savedColorsService';
import { rgbToHex } from '../utils/color';
import { suggestColorName } from '../utils/colorNameSuggestion';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Result'>;

export function ResultScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { selectedColor } = route.params;
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [match, setMatch] = useState<BestColorMatch | null>(null);
  const [rankedMatches, setRankedMatches] = useState<RankedColorMatch[]>([]);
  const [saveTitle, setSaveTitle] = useState('');

  const queryHex = selectedColor.hex ?? rgbToHex(selectedColor);
  const captureUri = useMemo(() => sessionService.getSession().capturedPhoto?.uri, []);

  const suggestedSaveName = useMemo(
    () =>
      suggestColorName({
        r: Math.round(selectedColor.r),
        g: Math.round(selectedColor.g),
        b: Math.round(selectedColor.b),
      }),
    [selectedColor.r, selectedColor.g, selectedColor.b],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const run = async () => {
      const service = new ColorComparisonService();
      const withHex = { ...selectedColor, hex: queryHex };
      const source = new ImageColorSource(withHex);
      const reference = new DatabaseColorSource();
      let ranked: RankedColorMatch[] = [];
      try {
        // One pass: the best match is the first ranked entry (avoids a second GET /colors).
        ranked = await service.findTopMatches(source, reference, 5);
      } catch (e) {
        if (__DEV__) console.warn('[Result] comparison failed', e);
      }
      if (!cancelled) {
        setRankedMatches(ranked);
        setMatch(ranked[0] ?? null);
        setLoading(false);
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [selectedColor, queryHex]);
  const matchCount = rankedMatches.length;
  const result = match;

  const similarityPct = match ? Math.max(0, Math.min(100, Math.round(match.similarity * 100))) : 0;
  const deltaEText = match ? match.distance.toFixed(2) : t('common.emDash');
  const matchedHex =
    match?.matchedColor.hex ??
    (match?.matchedColor ? rgbToHex(match.matchedColor) : '#000000');

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingTop: 20 + insets.top, paddingBottom: 28 + insets.bottom },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.card}>
        <Text style={styles.headline}>{t('result.headline')}</Text>
        <Text style={styles.subhead}>{t('result.subhead', { count: matchCount })}</Text>

        {loading ? (
          <View style={styles.loadingBlock}>
            <ActivityIndicator size="large" color="#fff" />
            <Text style={styles.loadingText}>{t('result.loading')}</Text>
          </View>
        ) : result ? (
          <>
            <View style={styles.similarityBlock}>
              <Text style={styles.similarityValue}>{t('result.similarityPct', { pct: String(similarityPct) })}</Text>
              <Text style={styles.similarityLabel}>{t('result.similarityLabel')}</Text>
              <Text style={styles.distanceText}>
                {t('result.distanceLine', {
                  delta: deltaEText,
                  label: translateDeltaELabel(t, result.label),
                })}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${similarityPct}%` }]} />
              </View>
            </View>

            <View style={styles.swatchRow}>
              <View style={styles.column}>
                <View style={[styles.bigSwatch, { backgroundColor: queryHex }]} />
                <Text style={styles.columnTitle}>{t('result.yourColor')}</Text>
                <Text style={styles.hexVal}>{queryHex}</Text>
              </View>
              <View style={styles.column}>
                <View style={[styles.bigSwatch, { backgroundColor: matchedHex }]} />
                <Text style={styles.columnTitle}>
                  {result.matchedColor.name ?? t('result.matchFallback')}
                </Text>
                <Text style={styles.hexVal}>{matchedHex}</Text>
              </View>
            </View>

            {rankedMatches.length > 1 ? (
              <View style={styles.rankList}>
                <Text style={styles.rankTitle}>{t('result.topAlternatives')}</Text>
                {rankedMatches.slice(1).map((entry, idx) => {
                  const altHex = entry.matchedColor.hex ?? rgbToHex(entry.matchedColor);
                  const altPct = Math.round(entry.similarity * 100);
                  return (
                    <View key={`${entry.matchedColor.name ?? 'match'}-${idx}`} style={styles.rankRow}>
                      <View style={[styles.rankSwatch, { backgroundColor: altHex }]} />
                      <View style={styles.rankMeta}>
                        <Text style={styles.rankName}>{entry.matchedColor.name ?? altHex}</Text>
                        <Text style={styles.rankHint}>
                          {t('result.rankHint', {
                            hex: altHex,
                            distance: entry.distance.toFixed(2),
                            label: translateDeltaELabel(t, entry.label),
                          })}
                        </Text>
                      </View>
                      <Text style={styles.rankPct}>{t('result.similarityPct', { pct: String(altPct) })}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </>
        ) : (
          <Text style={styles.emptyText}>{t('result.empty')}</Text>
        )}

        {!loading && result ? (
          <View style={styles.saveTitleBlock}>
            <Text style={styles.saveTitleLabel}>{t('result.saveTitleLabel')}</Text>
            <TextInput
              value={saveTitle}
              onChangeText={setSaveTitle}
              placeholder={suggestedSaveName}
              placeholderTextColor={theme.muted}
              style={styles.saveTitleInput}
              autoCapitalize="words"
              editable={!saving}
              accessibilityLabel={t('result.saveTitleA11y')}
            />
            <Text style={styles.saveTitleHint}>{t('result.saveTitleHint')}</Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('result.saveSelectedA11y')}
          disabled={saving}
          onPress={async () => {
            setSaving(true);
            const name = saveTitle.trim() || suggestedSaveName;
            const saveResult = await saveColor({
              color: { ...selectedColor, hex: queryHex },
              name,
            });
            setSaving(false);
            if (saveResult.ok) {
              Alert.alert(t('result.alertSavedTitle'), t('result.alertSavedBody', { hex: saveResult.data.hex }));
            } else {
              Alert.alert(t('result.alertNotSavedTitle'), t(saveResult.messageKey));
            }
          }}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed ? styles.captureButtonPressed : null,
            saving ? styles.secondaryButtonDisabled : null,
          ]}
        >
          <Text style={styles.secondaryButtonText}>
            {saving ? t('result.saving') : t('result.saveSelected')}
          </Text>
        </Pressable>

        {captureUri ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('result.logPhotoA11y')}
            onPress={() =>
              navigation.navigate('SavePhotoCapture', { uri: captureUri, sampledHex: queryHex })
            }
            style={styles.secondaryButton}
          >
            <Text style={styles.secondaryButtonText}>{t('result.logPhoto')}</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('result.backHomeA11y')}
          onPress={() => {
            sessionService.reset();
            navigation.navigate('Home');
          }}
          style={styles.homeButton}
        >
          <Text style={styles.homeButtonText}>{t('result.backHome')}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: theme.bg },
  scrollContent: { paddingHorizontal: 16, flexGrow: 1, justifyContent: 'center' },
  card: {
    backgroundColor: theme.cardBg,
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    gap: 16,
  },
  headline: { color: '#fff', fontSize: 24, fontWeight: '900' },
  subhead: { color: theme.muted, fontSize: 14, fontWeight: '600', marginTop: -8 },
  loadingBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  loadingText: { color: theme.softText, fontSize: 14, fontWeight: '700' },
  similarityBlock: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    gap: 8,
  },
  similarityValue: { color: '#fff', fontSize: 36, fontWeight: '900' },
  similarityLabel: { color: theme.muted, fontSize: 12, fontWeight: '700' },
  distanceText: { color: theme.softText, fontSize: 12, fontWeight: '600' },
  barTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden',
    marginTop: 4,
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#fff',
  },
  swatchRow: { flexDirection: 'row', gap: 14 },
  column: { flex: 1, gap: 8 },
  bigSwatch: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  columnTitle: { color: theme.softText, fontSize: 13, fontWeight: '800' },
  hexVal: { color: '#fff', fontSize: 15, fontWeight: '800' },
  emptyText: { color: theme.muted, fontSize: 14, fontWeight: '600', textAlign: 'center' },
  saveTitleBlock: { gap: 6, marginTop: 4 },
  saveTitleLabel: { color: theme.softText, fontSize: 12, fontWeight: '800' },
  saveTitleInput: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: theme.text,
    fontSize: 16,
    fontWeight: '600',
  },
  saveTitleHint: { color: theme.muted, fontSize: 11, fontWeight: '600', lineHeight: 16 },
  secondaryButton: {
    marginTop: 8,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonDisabled: { opacity: 0.55 },
  captureButtonPressed: { opacity: 0.92 },
  secondaryButtonText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  rankList: {
    marginTop: 4,
    gap: 8,
  },
  rankTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  rankSwatch: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  rankMeta: { flex: 1 },
  rankName: { color: '#fff', fontSize: 12, fontWeight: '700' },
  rankHint: { color: theme.softText, fontSize: 11, fontWeight: '600' },
  rankPct: { color: '#fff', fontSize: 12, fontWeight: '800' },
  homeButton: {
    marginTop: 8,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeButtonText: { color: '#000', fontWeight: '900', fontSize: 17 },
});
