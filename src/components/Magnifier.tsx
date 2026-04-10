import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DownscaledBitmap } from '../services/pixelSamplingService';
import type { Rgb } from '../types/color';
import { rgbToHex } from '../utils/color';
import { clampInt } from '../utils/geometry';

interface Props {
  bitmap: DownscaledBitmap;
  centerX: number;
  centerY: number;
  frameX: number;
  frameY: number;
  frameWidth: number;
  frameHeight: number;
  /** Outer diameter in px */
  diameter?: number;
  gridSize?: number;
}

export function Magnifier({
  bitmap,
  centerX,
  centerY,
  frameX,
  frameY,
  frameWidth,
  frameHeight,
  diameter = 132,
  gridSize = 17,
}: Props) {
  const half = Math.floor(gridSize / 2);
  const cellSize = Math.floor(diameter / gridSize);

  const colors = useMemo(() => {
    const out: string[] = new Array(gridSize * gridSize);
    for (let gy = 0; gy < gridSize; gy += 1) {
      for (let gx = 0; gx < gridSize; gx += 1) {
        const sx = clampInt(centerX + (gx - half), 0, bitmap.width - 1);
        const sy = clampInt(centerY + (gy - half), 0, bitmap.height - 1);
        const idx = (sy * bitmap.width + sx) * 4;
        const r = bitmap.rgba[idx];
        const g = bitmap.rgba[idx + 1];
        const b = bitmap.rgba[idx + 2];
        const rgb: Rgb = { r, g, b };
        out[gy * gridSize + gx] = rgbToHex(rgb);
      }
    }
    return out;
  }, [bitmap, centerX, centerY, gridSize, half]);

  const idxCenter = half * gridSize + half;
  const centerHex = colors[idxCenter] ?? '#000000';

  const left = Math.max(0, Math.min(frameX - diameter / 2, frameWidth - diameter));
  const top = Math.max(0, Math.min(frameY - diameter - 28, frameHeight - diameter - 36));

  const r = diameter / 2;

  return (
    <View pointerEvents="none" style={[styles.wrap, { left, top, width: diameter }]}>
      <View style={[styles.gridClip, { width: diameter, height: diameter, borderRadius: r }]}>
        <View style={styles.grid}>
          {colors.map((hex, i) => {
            const px = i % gridSize;
            const py = Math.floor(i / gridSize);
            return (
              <View
                // eslint-disable-next-line react/no-array-index-key
                key={i}
                style={{
                  position: 'absolute',
                  left: px * cellSize,
                  top: py * cellSize,
                  width: cellSize,
                  height: cellSize,
                  backgroundColor: hex,
                }}
              />
            );
          })}
        </View>
        <View style={[styles.reticleH, { top: r - 1, width: diameter }]} />
        <View style={[styles.reticleV, { left: r - 1, height: diameter }]} />
        <View style={[styles.reticleDot, { top: r - 4, left: r - 4 }]} />
      </View>
      <View style={[styles.hexPill, { borderRadius: 10 }]}>
        <Text style={styles.hexText}>{centerHex}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    alignItems: 'center',
    gap: 6,
  },
  gridClip: {
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  grid: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  reticleH: {
    position: 'absolute',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  reticleV: {
    position: 'absolute',
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  reticleDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#111',
    backgroundColor: 'rgba(255,255,255,0.95)',
  },
  hexPill: {
    marginTop: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'rgba(0,0,0,0.72)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  hexText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
