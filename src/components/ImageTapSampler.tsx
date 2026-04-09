import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Rgb } from '../types/color';
import {
  createDownscaledBitmap,
  sampleBitmapRegion,
  type DownscaledBitmap,
} from '../services/pixelSamplingService';
import { clampInt } from '../utils/geometry';
import type { ColorUniformityResult } from '../utils/colorUniformity';
import { SamplingMagnifier } from './SamplingMagnifier';

interface Props {
  uri: string;
  imageWidth: number;
  imageHeight: number;
  onSample: (rgb: Rgb, uniformity?: ColorUniformityResult) => void;
  targetDownscaleWidth?: number;
  areaSize?: number;
  /** When bitmap is ready, sample the center once (demo mode). */
  autoSampleCenterOnce?: boolean;
}

export function ImageTapSampler({
  uri,
  imageWidth,
  imageHeight,
  onSample,
  targetDownscaleWidth = 256,
  areaSize = 7,
  autoSampleCenterOnce = false,
}: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const horizontalPadding = 16;
  const safeW = Math.max(1, imageWidth);
  const safeH = Math.max(1, imageHeight);
  const contentWidth = Math.max(1, screenWidth - horizontalPadding * 2);
  const aspect = safeH / safeW;
  const contentHeight = Math.max(1, Math.round(contentWidth * aspect));

  const [bitmap, setBitmap] = useState<DownscaledBitmap | null>(null);
  const [samplerStatus, setSamplerStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryKey, setRetryKey] = useState(0);
  const [marker, setMarker] = useState<{ x: number; y: number } | null>(null);
  const [magnifier, setMagnifier] = useState<{
    token: number;
    centerX: number;
    centerY: number;
    frameX: number;
    frameY: number;
  } | null>(null);
  const frameSize = useMemo(() => ({ w: contentWidth, h: contentHeight }), [contentWidth, contentHeight]);
  const magnifierTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoSampledRef = useRef(false);
  const onSampleRef = useRef(onSample);
  onSampleRef.current = onSample;

  useEffect(() => {
    autoSampledRef.current = false;
  }, [uri, autoSampleCenterOnce]);

  useEffect(() => {
    let cancelled = false;
    setBitmap(null);
    setSamplerStatus('loading');
    createDownscaledBitmap(uri, targetDownscaleWidth)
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
  }, [uri, targetDownscaleWidth, retryKey]);

  useEffect(() => {
    setMarker(null);
  }, [uri, frameSize.w, frameSize.h]);

  useEffect(() => {
    if (!bitmap || !autoSampleCenterOnce || autoSampledRef.current || samplerStatus !== 'ready') return;
    autoSampledRef.current = true;

    const bx = clampInt(Math.floor(bitmap.width / 2), 0, bitmap.width - 1);
    const by = clampInt(Math.floor(bitmap.height / 2), 0, bitmap.height - 1);

    const scale = Math.min(frameSize.w / safeW, frameSize.h / safeH);
    const drawnW = safeW * scale;
    const drawnH = safeH * scale;
    const offsetX = (frameSize.w - drawnW) / 2;
    const offsetY = (frameSize.h - drawnH) / 2;
    const markerX = offsetX + ((bx + 0.5) / bitmap.width) * drawnW;
    const markerY = offsetY + ((by + 0.5) / bitmap.height) * drawnH;
    setMarker({ x: markerX, y: markerY });

    const token = Date.now();
    setMagnifier({ token, centerX: bx, centerY: by, frameX: markerX, frameY: markerY });
    if (magnifierTimeoutRef.current) clearTimeout(magnifierTimeoutRef.current);
    magnifierTimeoutRef.current = setTimeout(() => {
      setMagnifier((cur) => (cur?.token === token ? null : cur));
    }, 900);

    const { rgb, uniformity } = sampleBitmapRegion(bitmap, bx, by, areaSize);
    onSampleRef.current(rgb, uniformity);
  }, [bitmap, autoSampleCenterOnce, samplerStatus, areaSize, frameSize.w, frameSize.h, safeW, safeH]);

  const onPress = (evt: { nativeEvent: { locationX: number; locationY: number } }) => {
    if (!bitmap || samplerStatus !== 'ready') return;
    const { locationX, locationY } = evt.nativeEvent;

    const scale = Math.min(frameSize.w / safeW, frameSize.h / safeH);
    const drawnW = safeW * scale;
    const drawnH = safeH * scale;
    const offsetX = (frameSize.w - drawnW) / 2;
    const offsetY = (frameSize.h - drawnH) / 2;

    const inX = locationX - offsetX;
    const inY = locationY - offsetY;
    if (inX < 0 || inY < 0 || inX > drawnW || inY > drawnH) return;

    const nx = inX / drawnW;
    const ny = inY / drawnH;

    const bx = clampInt(nx * bitmap.width, 0, bitmap.width - 1);
    const by = clampInt(ny * bitmap.height, 0, bitmap.height - 1);

    const markerX = offsetX + ((bx + 0.5) / bitmap.width) * drawnW;
    const markerY = offsetY + ((by + 0.5) / bitmap.height) * drawnH;
    setMarker({ x: markerX, y: markerY });

    const token = Date.now();
    setMagnifier({ token, centerX: bx, centerY: by, frameX: markerX, frameY: markerY });
    if (magnifierTimeoutRef.current) clearTimeout(magnifierTimeoutRef.current);
    magnifierTimeoutRef.current = setTimeout(() => {
      setMagnifier((cur) => (cur?.token === token ? null : cur));
    }, 900);

    const { rgb, uniformity } = sampleBitmapRegion(bitmap, bx, by, areaSize);
    onSample(rgb, uniformity);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.imageFrame, { width: contentWidth, height: contentHeight }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        <Pressable
          onPressIn={onPress}
          style={StyleSheet.absoluteFill}
          disabled={samplerStatus !== 'ready'}
        />
        {marker ? (
          <View
            pointerEvents="none"
            style={[
              styles.marker,
              {
                left: marker.x - MARKER_SIZE / 2,
                top: marker.y - MARKER_SIZE / 2,
              },
            ]}
          >
            <View style={styles.markerHorizontal} />
            <View style={styles.markerVertical} />
            <View style={styles.markerCenter} />
          </View>
        ) : null}
        {magnifier && bitmap ? (
          <SamplingMagnifier
            bitmap={bitmap}
            centerX={magnifier.centerX}
            centerY={magnifier.centerY}
            frameX={magnifier.frameX}
            frameY={magnifier.frameY}
            frameWidth={frameSize.w}
            frameHeight={frameSize.h}
          />
        ) : null}
        {samplerStatus === 'loading' ? (
          <View pointerEvents="none" style={styles.statusPill}>
            <Text style={styles.statusText}>Preparing sampler…</Text>
          </View>
        ) : null}
        {samplerStatus === 'error' ? (
          <View style={styles.errorOverlay}>
            <Text style={styles.statusText}>Could not load this image for sampling.</Text>
            <Pressable
              onPress={() => setRetryKey((k) => k + 1)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const MARKER_SIZE = 22;

const styles = StyleSheet.create({
  container: { padding: 16, alignItems: 'center' },
  imageFrame: {
    backgroundColor: '#111',
    borderRadius: 12,
    overflow: 'hidden',
  },
  marker: {
    position: 'absolute',
    width: MARKER_SIZE,
    height: MARKER_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerHorizontal: {
    position: 'absolute',
    width: MARKER_SIZE,
    height: 2,
    backgroundColor: '#fff',
    opacity: 0.95,
  },
  markerVertical: {
    position: 'absolute',
    width: 2,
    height: MARKER_SIZE,
    backgroundColor: '#fff',
    opacity: 0.95,
  },
  markerCenter: {
    width: 6,
    height: 6,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: '#111',
    backgroundColor: '#fff',
  },
  statusPill: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  statusText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 12,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  retryButtonText: { color: '#000', fontWeight: '800', fontSize: 14 },
});
