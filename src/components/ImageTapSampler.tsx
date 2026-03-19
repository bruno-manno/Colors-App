import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Rgb } from '../types/color';
import { createDownscaledBitmap, sampleBitmapPixel, type DownscaledBitmap } from '../services/pixelSamplingService';
import { clampInt } from '../utils/geometry';

interface Props {
  uri: string;
  imageWidth: number;
  imageHeight: number;
  onSample: (rgb: Rgb) => void;
  targetDownscaleWidth?: number;
}

export function ImageTapSampler({
  uri,
  imageWidth,
  imageHeight,
  onSample,
  targetDownscaleWidth = 96,
}: Props) {
  const { width: screenWidth } = useWindowDimensions();
  const horizontalPadding = 16;
  const contentWidth = Math.max(1, screenWidth - horizontalPadding * 2);
  const aspect = imageWidth > 0 ? imageHeight / imageWidth : 1;
  const contentHeight = Math.max(1, Math.round(contentWidth * aspect));

  const [bitmap, setBitmap] = useState<DownscaledBitmap | null>(null);
  const [samplerStatus, setSamplerStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const frameSize = useMemo(() => ({ w: contentWidth, h: contentHeight }), [contentWidth, contentHeight]);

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
  }, [uri, targetDownscaleWidth]);

  const onPress = (evt: { nativeEvent: { locationX: number; locationY: number } }) => {
    if (!bitmap) return;
    const { locationX, locationY } = evt.nativeEvent;

    // The image uses `resizeMode="contain"`, so it may be letterboxed inside the frame.
    // We map taps into the *drawn* image rect to avoid sampling drift near the bars.
    const scale = Math.min(frameSize.w / imageWidth, frameSize.h / imageHeight);
    const drawnW = imageWidth * scale;
    const drawnH = imageHeight * scale;
    const offsetX = (frameSize.w - drawnW) / 2;
    const offsetY = (frameSize.h - drawnH) / 2;

    const inX = locationX - offsetX;
    const inY = locationY - offsetY;
    if (inX < 0 || inY < 0 || inX > drawnW || inY > drawnH) return;

    const nx = inX / drawnW;
    const ny = inY / drawnH;

    const bx = clampInt(nx * bitmap.width, 0, bitmap.width - 1);
    const by = clampInt(ny * bitmap.height, 0, bitmap.height - 1);

    onSample(sampleBitmapPixel(bitmap, bx, by));
  };

  return (
    <View style={styles.container}>
      <View style={[styles.imageFrame, { width: contentWidth, height: contentHeight }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" />
        <Pressable onPress={onPress} style={StyleSheet.absoluteFill} />
        {samplerStatus !== 'ready' ? (
          <View pointerEvents="none" style={styles.statusPill}>
            <Text style={styles.statusText}>
              {samplerStatus === 'loading' ? 'Preparing sampler…' : 'Sampling unavailable'}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, alignItems: 'center' },
  imageFrame: {
    backgroundColor: '#111',
    borderRadius: 12,
    overflow: 'hidden',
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
});

