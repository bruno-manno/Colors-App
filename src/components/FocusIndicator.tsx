import { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

interface Props {
  token: number;
  x: number;
  y: number;
  size?: number;
  durationMs?: number;
  onDone: (token: number) => void;
}

export function FocusIndicator({ token, x, y, size = 54, durationMs = 600, onDone }: Props) {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.85)).current;

  const positionStyle = useMemo(
    () => ({
      left: x - size / 2,
      top: y - size / 2,
      width: size,
      height: size,
    }),
    [x, y, size],
  );

  useEffect(() => {
    opacity.setValue(0);
    scale.setValue(0.85);

    const appearMs = 120;
    const fadeMs = Math.max(1, durationMs - appearMs);

    const opacityAnim = Animated.sequence([
      Animated.timing(opacity, {
        toValue: 1,
        duration: appearMs,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 0,
        duration: fadeMs,
        useNativeDriver: true,
      }),
    ]);

    const scaleAnim = Animated.sequence([
      Animated.timing(scale, {
        toValue: 1.15,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1.0,
        duration: Math.max(1, durationMs - 220),
        useNativeDriver: true,
      }),
    ]);

    Animated.parallel([opacityAnim, scaleAnim]).start(({ finished }) => {
      if (finished) onDone(token);
    });
  }, [durationMs, onDone, opacity, scale, token]);

  return (
    <View pointerEvents="none" style={[styles.root, positionStyle]}>
      <Animated.View style={[styles.ring, { opacity, transform: [{ scale }] }]} />
      <View style={styles.centerDot} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    width: '100%',
    height: '100%',
    borderRadius: 9999,
    borderWidth: 2,
    borderColor: '#fff',
  },
  centerDot: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
});

