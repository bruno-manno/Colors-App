import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Magnifier } from '../components/Magnifier';
import type { RootStackParamList } from '../navigation/types';
import {
  createDownscaledBitmap,
  type RegionSamplingStats,
  sampleBitmapRegion,
  type DownscaledBitmap,
} from '../services/pixelSamplingService';
import type { Color } from '../types/color';
import { rgbToHex } from '../utils/color';
import { centerFramePoint, framePointToBitmapPixel } from '../utils/imageSampling';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ColorPicker'>;

const TARGET_DOWNSCALE = 256;
const REGION_SIZES = [
  { label: 'S', value: 7 },
  { label: 'M', value: 11 },
  { label: 'L', value: 15 },
] as const;

export function ColorPickerScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { uri, width, height } = route.params;
  const insets = useSafeAreaInsets();
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);

  const [frameSize, setFrameSize] = useState({ w: 0, h: 0 });
  const [bitmap, setBitmap] = useState<DownscaledBitmap | null>(null);
  const [samplerStatus, setSamplerStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryKey, setRetryKey] = useState(0);
  const [touchPos, setTouchPos] = useState<{ x: number; y: number } | null>(null);
  const [bitmapCenter, setBitmapCenter] = useState<{ bx: number; by: number } | null>(null);
  const [selectedColor, setSelectedColor] = useState<Color | null>(null);
  const [samplingStats, setSamplingStats] = useState<RegionSamplingStats | null>(null);
  const [dragging, setDragging] = useState(false);
  const [regionSize, setRegionSize] = useState<(typeof REGION_SIZES)[number]['value']>(11);
  const initializedRef = useRef(false);

  useEffect(() => {
    initializedRef.current = false;
  }, [uri]);

  useEffect(() => {
    let cancelled = false;
    setBitmap(null);
    setSamplerStatus('loading');
    createDownscaledBitmap(uri, TARGET_DOWNSCALE)
      .then((b) => {
        if (!cancelled) {
          setBitmap(b);
          setSamplerStatus('ready');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBitmap(null);
          setSamplerStatus('error');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [uri, retryKey]);

  const sampleAt = useCallback(
    (x: number, y: number) => {
      if (!bitmap || frameSize.w < 1 || frameSize.h < 1) return;
      const p = framePointToBitmapPixel(
        x,
        y,
        frameSize.w,
        frameSize.h,
        safeW,
        safeH,
        bitmap.width,
        bitmap.height,
      );
      if (!p) return;
      const { rgb, stats } = sampleBitmapRegion(bitmap, p.bx, p.by, regionSize, 0.12);
      setSelectedColor({ ...rgb, hex: rgbToHex(rgb) });
      setSamplingStats(stats);
      setTouchPos({ x, y });
      setBitmapCenter({ bx: p.bx, by: p.by });
    },
    [bitmap, frameSize.w, frameSize.h, safeW, safeH, regionSize],
  );

  useEffect(() => {
    if (!bitmap || frameSize.w < 1 || frameSize.h < 1 || initializedRef.current) return;
    initializedRef.current = true;
    const c = centerFramePoint(frameSize.w, frameSize.h, safeW, safeH);
    sampleAt(c.x, c.y);
  }, [bitmap, frameSize.w, frameSize.h, safeW, safeH, sampleAt]);

  /** S/M/L only updated `regionSize`; the last sample must be recomputed at the same point. */
  useEffect(() => {
    if (!touchPos) return;
    sampleAt(touchPos.x, touchPos.y);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-sample when area size (or mapping) changes, not on every pan tick
  }, [regionSize, sampleAt]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => samplerStatus === 'ready',
        onMoveShouldSetPanResponder: () => samplerStatus === 'ready',
        onPanResponderGrant: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          sampleAt(locationX, locationY);
          setDragging(true);
        },
        onPanResponderMove: (evt) => {
          const { locationX, locationY } = evt.nativeEvent;
          sampleAt(locationX, locationY);
        },
        onPanResponderRelease: () => setDragging(false),
        onPanResponderTerminate: () => setDragging(false),
      }),
    [sampleAt, samplerStatus],
  );

  const hexDisplay = selectedColor?.hex ?? t('common.emDash');
  const canConfirm = Boolean(selectedColor?.hex);

  const samplingMetaLine =
    samplingStats &&
    t('colorPicker.samplingPatch', {
      w: String(samplingStats.patchWidth),
      h: String(samplingStats.patchHeight),
      total: String(samplingStats.totalPixels),
      kept: String(samplingStats.keptPixels),
      spread: samplingStats.patchSpreadDeltaE.toFixed(2),
    });

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: 8 + insets.top }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.backPill}
        >
          <Text style={styles.backText}>{t('common.back')}</Text>
        </Pressable>
        <Text style={styles.title}>{t('colorPicker.title')}</Text>
        <View style={styles.backPlaceholder} />
      </View>

      <View style={styles.imageWrap}>
        <View
          style={styles.imageFrame}
          onLayout={(e) => {
            const { width: w, height: h } = e.nativeEvent.layout;
            setFrameSize({ w, h });
          }}
        >
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
          {samplerStatus === 'ready' ? (
            <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers} />
          ) : null}

          {bitmap && touchPos && bitmapCenter && frameSize.w > 0 ? (
            <Magnifier
              bitmap={bitmap}
              centerX={bitmapCenter.bx}
              centerY={bitmapCenter.by}
              frameX={touchPos.x}
              frameY={touchPos.y}
              frameWidth={frameSize.w}
              frameHeight={frameSize.h}
            />
          ) : null}

          {samplerStatus === 'loading' ? (
            <View pointerEvents="none" style={styles.statusPill}>
              <ActivityIndicator color="#fff" size="small" />
              <Text style={styles.statusText}>{t('colorPicker.preparing')}</Text>
            </View>
          ) : null}

          {samplerStatus === 'error' ? (
            <View style={styles.errorOverlay}>
              <Text style={styles.errorText}>{t('colorPicker.loadError')}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('colorPicker.retryA11y')}
                onPress={() => setRetryKey((k) => k + 1)}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>{t('common.retry')}</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      <View style={[styles.bottomBar, { paddingBottom: 12 + insets.bottom }]}>
        <Text style={styles.hint}>
          {dragging ? t('colorPicker.hintAdjust') : t('colorPicker.hintDrag')}
        </Text>
        {samplingStats && samplingMetaLine ? (
          <View style={styles.samplingBlock}>
            <Text style={styles.samplingMeta}>{samplingMetaLine}</Text>
            <Text style={styles.samplingMetaSecondary}>{t('colorPicker.samplingNote')}</Text>
          </View>
        ) : null}
        <View style={styles.sizeRow}>
          {REGION_SIZES.map((entry) => {
            const active = entry.value === regionSize;
            return (
              <Pressable
                key={entry.label}
                accessibilityRole="button"
                accessibilityLabel={t('common.patchSizeA11y', { size: entry.label })}
                onPress={() => setRegionSize(entry.value)}
                style={[styles.sizePill, active ? styles.sizePillActive : null]}
              >
                <Text style={[styles.sizePillText, active ? styles.sizePillTextActive : null]}>
                  {entry.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.previewRow}>
          <View style={[styles.previewSwatch, { backgroundColor: canConfirm ? hexDisplay : '#333' }]} />
          <View style={styles.previewMeta}>
            <Text style={styles.previewLabel}>{t('colorPicker.selectedLabel')}</Text>
            <Text style={styles.previewHex}>{hexDisplay}</Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('colorPicker.confirmA11y')}
          accessibilityHint={t('colorPicker.confirmHint')}
          disabled={!canConfirm}
          onPress={() => {
            if (!selectedColor?.hex) return;
            navigation.navigate('Result', {
              selectedColor: { r: selectedColor.r, g: selectedColor.g, b: selectedColor.b, hex: selectedColor.hex },
            });
          }}
          style={({ pressed }) => [
            styles.confirmButton,
            !canConfirm ? styles.confirmButtonDisabled : null,
            pressed && canConfirm ? styles.confirmButtonPressed : null,
          ]}
        >
          <Text style={styles.confirmButtonText}>{t('colorPicker.confirm')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
  backPill: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    minWidth: 72,
    alignItems: 'center',
  },
  backPlaceholder: { minWidth: 72 },
  backText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  title: { color: '#fff', fontWeight: '900', fontSize: 16 },
  imageWrap: { flex: 1, paddingHorizontal: 0 },
  imageFrame: {
    flex: 1,
    backgroundColor: '#050505',
    overflow: 'hidden',
  },
  statusPill: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  statusText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 14,
  },
  errorText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  retryButton: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  retryButtonText: { color: '#000', fontWeight: '800', fontSize: 15 },
  bottomBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: theme.cardBorder,
    backgroundColor: theme.panel,
  },
  hint: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  samplingBlock: { gap: 4, marginTop: -4 },
  samplingMeta: {
    color: theme.softText,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  samplingMetaSecondary: {
    color: theme.muted,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 14,
  },
  sizeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  sizePill: {
    minWidth: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
  },
  sizePillActive: {
    backgroundColor: '#fff',
    borderColor: '#fff',
  },
  sizePillText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  sizePillTextActive: { color: '#000' },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  previewSwatch: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  previewMeta: { flex: 1, gap: 2 },
  previewLabel: { color: theme.softText, fontSize: 12, fontWeight: '800' },
  previewHex: { color: theme.text, fontSize: 20, fontWeight: '900' },
  confirmButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmButtonDisabled: { opacity: 0.45 },
  confirmButtonPressed: { opacity: 0.92 },
  confirmButtonText: { color: '#000', fontSize: 17, fontWeight: '900' },
});
