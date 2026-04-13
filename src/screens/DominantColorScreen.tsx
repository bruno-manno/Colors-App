import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { createDownscaledBitmap } from '../services/pixelSamplingService';
import { createColor } from '../services/colorsApi';
import { saveColor } from '../services/savedColorsService';
import type { Rgb } from '../types/color';
import { rgbToHex } from '../utils/color';
import { suggestColorName } from '../utils/colorNameSuggestion';
import { getDominantRgb } from '../utils/dominantColor';
import { theme } from '../utils/theme';

const TARGET_DOWNSCALE = 256;

type Props = NativeStackScreenProps<RootStackParamList, 'DominantColor'>;

export function DominantColorScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { uri } = route.params;
  const insets = useSafeAreaInsets();
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [dominantRgb, setDominantRgb] = useState<Rgb | null>(null);
  const [hex, setHex] = useState('');
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingLocal, setSavingLocal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    createDownscaledBitmap(uri, TARGET_DOWNSCALE)
      .then((bitmap) => {
        if (cancelled) return;
        const rgb = getDominantRgb(bitmap);
        const h = rgbToHex(rgb);
        const suggested = suggestColorName(rgb);
        setDominantRgb(rgb);
        setHex(h);
        setName(suggested);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [uri]);

  const resolvedTitle = () =>
    dominantRgb ? name.trim() || suggestColorName(dominantRgb) : '';

  const onSave = async () => {
    if (!dominantRgb || saving || savingLocal) return;
    const finalName = resolvedTitle();
    setSaving(true);
    const res = await createColor({ name: finalName, hex });
    setSaving(false);
    if (res.ok) {
      const local = await saveColor({
        color: { ...dominantRgb, hex },
        name: finalName,
        serverColorId: res.data.id,
      });
      if (!local.ok && local.messageKey !== 'savedColors.errors.duplicate') {
        if (__DEV__) {
          console.warn('[DominantColor] local mirror after server save failed', local.messageKey);
        }
      }
      navigation.navigate('ColorList');
      return;
    }
    if (res.status === 409) {
      Alert.alert(t('dominantColor.alertDuplicateTitle'), res.message);
      return;
    }
    Alert.alert(t('dominantColor.alertSaveFailedTitle'), res.message);
  };

  const onSaveLocal = async () => {
    if (!dominantRgb || saving || savingLocal) return;
    const finalName = resolvedTitle();
    setSavingLocal(true);
    const res = await saveColor({
      color: { ...dominantRgb, hex },
      name: finalName,
    });
    setSavingLocal(false);
    if (res.ok) {
      Alert.alert(t('result.alertSavedTitle'), t('result.alertSavedBody', { hex: res.data.hex }), [
        { text: t('common.ok'), onPress: () => navigation.navigate('ColorList') },
      ]);
      return;
    }
    Alert.alert(t('result.alertNotSavedTitle'), t(res.messageKey));
  };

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
        <Text style={styles.title}>{t('dominantColor.title')}</Text>
        <View style={styles.backPlaceholder} />
      </View>

      <View style={styles.previewWrap}>
        <Image
          source={{ uri }}
          style={styles.previewImage}
          resizeMode="contain"
        />
        {status === 'loading' ? (
          <View style={styles.statusOverlay}>
            <ActivityIndicator color="#fff" size="large" />
            <Text style={styles.statusText}>{t('dominantColor.detecting')}</Text>
          </View>
        ) : null}
        {status === 'error' ? (
          <View style={styles.statusOverlay}>
            <Text style={styles.errorText}>{t('dominantColor.analyzeError')}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dominantColor.goBackA11y')}
              onPress={() => navigation.goBack()}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>{t('dominantColor.goBack')}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <View style={[styles.panel, { paddingBottom: 12 + insets.bottom }]}>
        {status === 'ready' ? (
          <>
            <View style={styles.previewRow}>
              <View style={[styles.swatch, { backgroundColor: hex }]} />
              <View style={styles.previewMeta}>
                <Text style={styles.previewLabel}>{t('dominantColor.detectedLabel')}</Text>
                <Text style={styles.previewHex}>{hex}</Text>
              </View>
            </View>
            <Text style={styles.inputLabel}>{t('dominantColor.nameOptional')}</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t('dominantColor.namePlaceholder')}
              placeholderTextColor={theme.muted}
              style={styles.input}
              autoCapitalize="words"
              editable={!saving && !savingLocal}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dominantColor.saveColorA11y')}
              onPress={() => void onSave()}
              disabled={saving || savingLocal}
              style={({ pressed }) => [
                styles.saveBtn,
                saving || savingLocal ? styles.saveBtnDisabled : null,
                pressed && !(saving || savingLocal) ? styles.saveBtnPressed : null,
              ]}
            >
              {saving ? (
                <ActivityIndicator color="#000" />
              ) : (
                <Text style={styles.saveBtnText}>{t('dominantColor.saveColor')}</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dominantColor.saveOnDeviceA11y')}
              onPress={() => void onSaveLocal()}
              disabled={saving || savingLocal}
              style={({ pressed }) => [
                styles.saveLocalBtn,
                saving || savingLocal ? styles.saveLocalBtnDisabled : null,
                pressed && !(saving || savingLocal) ? styles.saveLocalBtnPressed : null,
              ]}
            >
              {savingLocal ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveLocalBtnText}>{t('dominantColor.saveOnDevice')}</Text>
              )}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('dominantColor.logPhotoA11y')}
              onPress={() => navigation.navigate('SavePhotoCapture', { uri, sampledHex: hex })}
              disabled={saving || savingLocal}
              style={({ pressed }) => [
                styles.logPhotoBtn,
                saving || savingLocal ? styles.logPhotoBtnDisabled : null,
                pressed && !(saving || savingLocal) ? styles.logPhotoBtnPressed : null,
              ]}
            >
              <Text style={styles.logPhotoBtnText}>{t('dominantColor.logPhoto')}</Text>
            </Pressable>
          </>
        ) : null}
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
  previewWrap: {
    flex: 1,
    backgroundColor: '#050505',
    overflow: 'hidden',
  },
  previewImage: { flex: 1, width: '100%' },
  statusOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    padding: 20,
  },
  statusText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  errorText: { color: '#ffb4b4', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  retryButton: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  retryButtonText: { color: '#000', fontWeight: '800', fontSize: 15 },
  panel: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: theme.cardBorder,
    backgroundColor: theme.panel,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  swatch: {
    width: 52,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  previewMeta: { flex: 1, gap: 2 },
  previewLabel: { color: theme.softText, fontSize: 12, fontWeight: '800' },
  previewHex: { color: theme.text, fontSize: 20, fontWeight: '900' },
  inputLabel: { color: theme.muted, fontSize: 12, fontWeight: '700' },
  input: {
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
  saveBtn: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnPressed: { opacity: 0.92 },
  saveBtnText: { color: '#000', fontSize: 17, fontWeight: '900' },
  saveLocalBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveLocalBtnDisabled: { opacity: 0.45 },
  saveLocalBtnPressed: { opacity: 0.9 },
  saveLocalBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  logPhotoBtn: {
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logPhotoBtnDisabled: { opacity: 0.45 },
  logPhotoBtnPressed: { opacity: 0.92 },
  logPhotoBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
