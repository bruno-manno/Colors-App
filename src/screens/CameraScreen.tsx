import { CameraView, type FlashMode, type FocusMode } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { useCameraPermission } from '../hooks/useCameraPermissions';
import { takePhoto } from '../services/cameraService';
import { FocusIndicator } from '../components/FocusIndicator';
import { sessionService } from '../services/sessionService';

type Props = NativeStackScreenProps<RootStackParamList, 'Camera'>;

function flashModeLabel(t: TFunction, mode: 'auto' | 'on' | 'off'): string {
  if (mode === 'auto') return t('camera.flashAuto');
  if (mode === 'on') return t('camera.flashOn');
  return t('camera.flashOff');
}

function flashModeA11y(t: TFunction, mode: 'auto' | 'on' | 'off'): string {
  const modeWord =
    mode === 'auto' ? t('common.flashAuto') : mode === 'on' ? t('common.flashOn') : t('common.flashOff');
  return t('common.flashSegment', { mode: modeWord });
}

export function CameraScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const intent = route.params?.intent ?? 'compare';
  const cameraRef = useRef<CameraView>(null);
  const { granted, requestPermission, canAskAgain } = useCameraPermission();
  const [capturing, setCapturing] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  type FlashModeOption = Extract<FlashMode, 'auto' | 'on' | 'off'>;
  const [flashMode, setFlashMode] = useState<FlashModeOption>('auto');

  const [autofocusMode, setAutofocusMode] = useState<FocusMode>('off');

  const autofocusTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [focusIndicator, setFocusIndicator] = useState<{ x: number; y: number; token: number } | null>(
    null,
  );
  const focusTokenRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (autofocusTimeoutRef.current) clearTimeout(autofocusTimeoutRef.current);
    };
  }, []);

  const onCapture = async () => {
    if (!granted || capturing) return;
    setCaptureError(null);
    setCapturing(true);
    try {
      const photo = await takePhoto(cameraRef);
      sessionService.setCapturedPhoto(photo);
      const w = Math.max(1, photo.width);
      const h = Math.max(1, photo.height);
      if (intent === 'save') {
        navigation.navigate('DominantColor', { uri: photo.uri, width: w, height: h });
      } else {
        navigation.navigate('ColorPicker', { uri: photo.uri, width: w, height: h });
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : t('camera.captureErrorGeneric');
      setCaptureError(msg);
      Alert.alert(t('camera.alertTitle'), msg);
    } finally {
      setCapturing(false);
    }
  };

  const triggerOneShotAutofocus = () => {
    if (autofocusTimeoutRef.current) clearTimeout(autofocusTimeoutRef.current);
    setAutofocusMode('on');
    autofocusTimeoutRef.current = setTimeout(() => setAutofocusMode('off'), 650);
  };

  const onFocusTapIn = (evt: { nativeEvent: { locationX: number; locationY: number } }) => {
    if (!granted || capturing) return;

    const { locationX, locationY } = evt.nativeEvent;
    const token = Date.now();
    focusTokenRef.current = token;
    setFocusIndicator({ x: locationX, y: locationY, token });
    triggerOneShotAutofocus();
  };

  if (!granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionTitle}>{t('camera.permissionTitle')}</Text>
        <Text style={styles.permissionBody}>
          {canAskAgain ? t('camera.permissionBodyAsk') : t('camera.permissionBodyDenied')}
        </Text>
        {canAskAgain ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('camera.grantPermissionA11y')}
            onPress={() => void requestPermission()}
            style={styles.permissionButton}
          >
            <Text style={styles.permissionButtonText}>{t('camera.grantPermission')}</Text>
          </Pressable>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('camera.openSettingsA11y')}
            onPress={() => void Linking.openSettings()}
            style={styles.permissionButton}
          >
            <Text style={styles.permissionButtonText}>{t('camera.openSettings')}</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.cameraContainer}>
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          flash={flashMode}
          autofocus={autofocusMode}
        />

        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel={t('camera.previewA11y')}
          accessibilityHint={t('camera.previewHint')}
          onPressIn={onFocusTapIn}
          disabled={!granted || capturing}
        />

        {intent === 'save' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            onPress={() => navigation.goBack()}
            hitSlop={12}
            style={[styles.backPillAbs, { top: 12 + insets.top }]}
          >
            <Text style={styles.backPillText}>{t('common.back')}</Text>
          </Pressable>
        ) : null}

        <View style={[styles.topBar, { paddingTop: 12 + insets.top }]}>
          <View style={styles.controlPill}>
            <Text style={styles.controlLabel}>{t('camera.flashLabel')}</Text>
            <View style={styles.segmented}>
              {(['auto', 'on', 'off'] as const).map((mode) => {
                const active = mode === flashMode;
                return (
                  <Pressable
                    key={mode}
                    accessibilityRole="button"
                    accessibilityLabel={flashModeA11y(t, mode)}
                    onPress={() => setFlashMode(mode)}
                    style={({ pressed }) => [
                      styles.segment,
                      active ? styles.segmentActive : null,
                      pressed && !active ? styles.segmentPressed : null,
                    ]}
                  >
                    <Text style={[styles.segmentText, active ? styles.segmentTextActive : null]}>
                      {flashModeLabel(t, mode)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        <View style={[styles.bottomBar, { bottom: 16 + insets.bottom }]}>
          {captureError ? (
            <Text style={styles.captureErrorText} numberOfLines={2}>
              {captureError}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={capturing ? t('camera.shutterBusyA11y') : t('camera.shutterA11y')}
            accessibilityHint={t('camera.shutterHint')}
            onPress={() => void onCapture()}
            disabled={capturing}
            style={({ pressed }) => [
              styles.captureButton,
              pressed && !capturing ? styles.captureButtonPressed : null,
              capturing ? styles.captureButtonDisabled : null,
            ]}
          >
            {capturing ? (
              <ActivityIndicator />
            ) : (
              <View style={styles.captureInner} />
            )}
          </Pressable>
        </View>

        {focusIndicator ? (
          <FocusIndicator
            token={focusIndicator.token}
            x={focusIndicator.x}
            y={focusIndicator.y}
            onDone={(doneToken) => {
              if (focusTokenRef.current === doneToken) setFocusIndicator(null);
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  cameraContainer: {
    flex: 1,
    backgroundColor: '#000',
    position: 'relative',
  },
  backPillAbs: {
    position: 'absolute',
    left: 12,
    zIndex: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  backPillText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  topBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  controlPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  controlLabel: { color: '#fff', fontSize: 12, fontWeight: '700', opacity: 0.92 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  segment: {
    paddingVertical: 8,
    paddingHorizontal: 10,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: { backgroundColor: 'rgba(255,255,255,0.92)' },
  segmentPressed: { backgroundColor: 'rgba(255,255,255,0.18)' },
  segmentText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  segmentTextActive: { color: '#000' },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  captureButton: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  captureInner: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#000' },
  captureButtonPressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  captureButtonDisabled: { opacity: 0.6 },
  captureErrorText: {
    color: '#ffb4b4',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 10,
    maxWidth: 280,
  },
  permissionContainer: { flex: 1, padding: 24, justifyContent: 'center', backgroundColor: '#fff' },
  permissionTitle: { fontSize: 18, fontWeight: '600', marginBottom: 8 },
  permissionBody: { fontSize: 15, color: '#444', marginBottom: 16, lineHeight: 22 },
  permissionButton: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionButtonText: { color: '#fff', fontWeight: '600' },
});
