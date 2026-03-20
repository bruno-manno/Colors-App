import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { DownscaledBitmap } from '../services/pixelSamplingService';
import type { Rgb } from '../types/color';
import { rgbToHex } from '../utils/color';
import { clampInt } from '../utils/geometry';

interface Props {
  bitmap: DownscaledBitmap;
  // Center in bitmap pixel coordinates.
  centerX: number;
  centerY: number;
  // Placement in the parent frame (pixels).
  frameX: number;
  frameY: number;
  frameWidth: number;
  frameHeight: number;

  // Render a grid of N x N pixels.
  gridSize?: number;
  boxSize?: number;
}

export function SamplingMagnifier({
  bitmap,
  centerX,
  centerY,
  frameX,
  frameY,
  frameWidth,
  frameHeight,
  gridSize = 20,
  boxSize = 120,
}: Props) {
  const half = Math.floor(gridSize / 2);
  const cellSize = Math.floor(boxSize / gridSize);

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
  }, [bitmap, centerX, centerY, gridSize]);

  const left = Math.max(0, Math.min(frameX - boxSize / 2, frameWidth - boxSize));
  const top = Math.max(0, Math.min(frameY - boxSize / 2, frameHeight - boxSize));

  return (
    <View style={[styles.root, { left, top, width: boxSize, height: boxSize }]}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    overflow: 'hidden',
  },
  grid: {
    flex: 1,
  },
});

