import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  const startCameraFlow = () => {
    sessionService.reset();
    navigation.navigate('Camera', { intent: 'compare' });
  };

  const openSavedColors = () => {
    navigation.navigate('ColorList');
  };

  const openDemoPhoto = () => {
    const src = Image.resolveAssetSource(require('../../assets/demo/demo-a.png'));
    if (!src?.uri) {
      Alert.alert(t('home.alertDemoTitle'), t('home.alertDemoMissing'));
      return;
    }
    const w = Math.max(1, src.width ?? 1);
    const h = Math.max(1, src.height ?? 1);
    sessionService.reset();
    sessionService.setCapturedPhoto({ uri: src.uri, width: w, height: h });
    navigation.navigate('ColorPicker', {
      uri: src.uri,
      width: w,
      height: h,
    });
  };

  const startGalleryFlow = async () => {
    setBusy(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(t('home.alertPhotosTitle'), t('home.alertPhotosBody'));
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 1,
      });
      if (picked.canceled || !picked.assets[0]) return;
      const asset = picked.assets[0];
      const w = Math.max(1, asset.width ?? 1);
      const h = Math.max(1, asset.height ?? 1);
      sessionService.reset();
      sessionService.setCapturedPhoto({ uri: asset.uri, width: w, height: h });
      navigation.navigate('ColorPicker', {
        uri: asset.uri,
        width: w,
        height: h,
      });
    } catch {
      Alert.alert(t('home.alertGalleryTitle'), t('home.alertGalleryError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContent,
        { paddingTop: 24 + insets.top, paddingBottom: 24 + insets.bottom },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.brandMarkWrap}>
        <Image
          source={require('../../assets/branding/aduro-icon.png')}
          style={styles.brandMark}
          resizeMode="contain"
          accessibilityRole="image"
          accessibilityLabel={t('home.brandLogoA11y')}
        />
      </View>
      <Text style={styles.title}>{t('home.title')}</Text>
      <Text style={styles.subtitle}>{t('home.subtitle')}</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.savedColorsA11y')}
        accessibilityHint={t('home.savedColorsHint')}
        disabled={busy}
        onPress={openSavedColors}
        style={styles.tertiaryButton}
      >
        <Text style={styles.tertiaryButtonText}>{t('home.savedColorsTitle')}</Text>
        <Text style={styles.tertiarySub}>{t('home.savedColorsSub')}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.takePhotoA11y')}
        accessibilityHint={t('home.takePhotoHint')}
        disabled={busy}
        onPress={startCameraFlow}
        style={styles.primaryButton}
      >
        <Text style={styles.primaryButtonText}>{t('home.takePhotoTitle')}</Text>
        <Text style={styles.primarySub}>{t('home.takePhotoSub')}</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.galleryA11y')}
        accessibilityHint={t('home.galleryHint')}
        disabled={busy}
        onPress={() => void startGalleryFlow()}
        style={styles.secondaryButton}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Text style={styles.secondaryButtonText}>{t('home.galleryTitle')}</Text>
            <Text style={styles.secondarySub}>{t('home.gallerySub')}</Text>
          </>
        )}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.demoA11y')}
        accessibilityHint={t('home.demoHint')}
        disabled={busy}
        onPress={openDemoPhoto}
        style={styles.secondaryButton}
      >
        <Text style={styles.secondaryButtonText}>{t('home.demoTitle')}</Text>
        <Text style={styles.secondarySub}>{t('home.demoSub')}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    backgroundColor: theme.bg,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
  },
  brandMarkWrap: {
    width: 88,
    height: 88,
    borderRadius: 20,
    backgroundColor: '#fff',
    padding: 8,
    marginBottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
    overflow: 'hidden',
  },
  brandMark: { width: 72, height: 72 },
  title: {
    color: '#fff',
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  subtitle: {
    color: '#a9a9a9',
    marginTop: 2,
    marginBottom: 8,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  tertiaryButton: {
    marginTop: 8,
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    width: '100%',
    maxWidth: 420,
    gap: 4,
  },
  tertiaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  tertiarySub: { color: '#888', fontSize: 12, fontWeight: '600' },
  primaryButton: {
    marginTop: 8,
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    width: '100%',
    maxWidth: 420,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
    elevation: 10,
    gap: 4,
  },
  primaryButtonText: { color: '#000', fontSize: 17, fontWeight: '900' },
  primarySub: { color: '#444', fontSize: 12, fontWeight: '600' },
  secondaryButton: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    width: '100%',
    maxWidth: 420,
    gap: 4,
  },
  secondaryButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondarySub: { color: '#aaa', fontSize: 12, fontWeight: '600' },
});
