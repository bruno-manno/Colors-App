import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { createPhotoCapture } from '../services/photosApi';
import { prepareImageForUpload } from '../services/saveCaptureProcessing';
import { savePhotoCaptureEntry } from '../services/savedColorsService';
import { loadSavedUsername, saveUsernamePreference } from '../services/usernamePreference';
import { sessionService } from '../services/sessionService';
import { parseTagsFromRawText } from '../utils/photoCaptureForm';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'SavePhotoCapture'>;

const PRIVACY_POLICY_URL = process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL?.trim() ?? '';

export function SavePhotoCaptureScreen({ route, navigation }: Props) {
  const { t } = useTranslation();
  const { uri, sampledHex } = route.params;
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [savingLocal, setSavingLocal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const u = await loadSavedUsername();
      if (!cancelled) setUsername(u);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const prepareUploadUri = async (): Promise<string | null> => {
    try {
      const prepared = await prepareImageForUpload(uri);
      return prepared.uri;
    } catch (prepErr) {
      if (__DEV__) {
        console.log('[SavePhotoCapture] prepareImageForUpload threw', prepErr);
      }
      Alert.alert(t('savePhoto.alertReadTitle'), t('savePhoto.alertReadBody'));
      return null;
    }
  };

  const onSave = async () => {
    if (__DEV__) {
      console.log('[SavePhotoCapture] onSave: enter', { saving });
    }
    if (saving || savingLocal) {
      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: exit early — already saving');
      }
      return;
    }
    const title = name.trim();
    if (!title) {
      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: exit early — empty title');
      }
      Alert.alert(t('savePhoto.alertNameTitle'), t('savePhoto.alertNameBody'));
      return;
    }
    const user = username.trim() || 'anonymous';
    const tags = parseTagsFromRawText(tagsText);
    if (__DEV__) {
      console.log('[SavePhotoCapture] onSave: passed validation', {
        titleLen: title.length,
        tagsCount: tags.length,
        hasSampledHex: Boolean(sampledHex),
      });
    }
    setSaving(true);
    let uploadUri: string | null = null;
    try {
      uploadUri = await prepareUploadUri();
      if (!uploadUri) {
        setSaving(false);
        return;
      }
      const finalInfo = await FileSystem.getInfoAsync(uploadUri);
      if (__DEV__) {
        console.log('[SavePhotoCapture] prepared file size', finalInfo.exists ? finalInfo.size : null);
      }

      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: before FileSystem.readAsStringAsync');
      }
      const imageBase64 = await FileSystem.readAsStringAsync(uploadUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: after readAsStringAsync');
      }

      if (!imageBase64 || imageBase64.length < 32) {
        if (__DEV__) {
          console.log('[SavePhotoCapture] onSave: exit — image read too short');
        }
        setSaving(false);
        Alert.alert(t('savePhoto.alertReadTitle'), t('savePhoto.alertReadEmpty'));
        return;
      }

      const uploadMime = 'image/jpeg';

      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: before createPhotoCapture', {
          mimeType: uploadMime,
          tagsCount: tags.length,
          descriptionLen: description.trim().length,
        });
      }
      const res = await createPhotoCapture({
        username: user,
        name: title,
        description: description.trim(),
        tags,
        mimeType: uploadMime,
        imageBase64,
        sampledHex: sampledHex ?? null,
      });
      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: after createPhotoCapture', {
          ok: res.ok,
          ...(res.ok ? {} : { status: res.status, message: res.message }),
        });
      }
      if (!res.ok) {
        setSaving(false);
        if (__DEV__) {
          console.log('[SavePhotoCapture] onSave: showing save-failed alert');
        }
        Alert.alert(t('savePhoto.alertSaveFailedTitle'), res.message);
        return;
      }

      const local = await savePhotoCaptureEntry({
        name: title,
        description: description.trim(),
        tags,
        username: user,
        sampledHex: sampledHex ?? null,
        preparedImageUri: uploadUri,
        serverCaptureId: res.data.id,
      });
      if (!local.ok) {
        if (__DEV__) {
          console.warn('[SavePhotoCapture] server OK but local list mirror failed', local.messageKey);
        }
      }

      setSaving(false);
      await saveUsernamePreference(user);
      sessionService.reset();
      Alert.alert(t('savePhoto.alertSavedTitle'), t('savePhoto.alertSavedBody'), [
        { text: t('common.ok'), onPress: () => navigation.navigate('Home') },
      ]);
    } catch (readErr) {
      if (__DEV__) {
        console.log('[SavePhotoCapture] onSave: readAsStringAsync threw', readErr);
      }
      setSaving(false);
      Alert.alert(t('savePhoto.alertReadTitle'), t('savePhoto.alertReadBody'));
    }
  };

  const onSaveLocalOnly = async () => {
    if (saving || savingLocal) return;
    const title = name.trim();
    if (!title) {
      Alert.alert(t('savePhoto.alertNameTitle'), t('savePhoto.alertNameBody'));
      return;
    }
    const user = username.trim() || 'anonymous';
    const tags = parseTagsFromRawText(tagsText);
    setSavingLocal(true);
    try {
      const uploadUri = await prepareUploadUri();
      if (!uploadUri) {
        setSavingLocal(false);
        return;
      }
      const local = await savePhotoCaptureEntry({
        name: title,
        description: description.trim(),
        tags,
        username: user,
        sampledHex: sampledHex ?? null,
        preparedImageUri: uploadUri,
      });
      setSavingLocal(false);
      if (!local.ok) {
        Alert.alert(t('savePhoto.alertSaveFailedTitle'), t(local.messageKey));
        return;
      }
      await saveUsernamePreference(user);
      Alert.alert(t('savePhoto.alertSavedLocalTitle'), t('savePhoto.alertSavedLocalBody'), [
        { text: t('common.ok'), onPress: () => navigation.navigate('ColorList') },
      ]);
    } catch (e) {
      if (__DEV__) {
        console.warn('[SavePhotoCapture] onSaveLocalOnly', e);
      }
      setSavingLocal(false);
      Alert.alert(t('savePhoto.alertReadTitle'), t('savePhoto.alertReadBody'));
    }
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
        <Text style={styles.title}>{t('savePhoto.title')}</Text>
        <View style={styles.backPlaceholder} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.thumbWrap}>
          <Image source={{ uri }} style={styles.thumb} resizeMode="cover" />
        </View>
        {sampledHex ? (
          <View style={styles.hexRow}>
            <View style={[styles.hexSwatch, { backgroundColor: sampledHex }]} />
            <Text style={styles.hexLabel}>{t('savePhoto.sampledHex', { hex: sampledHex })}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>{t('savePhoto.username')}</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder={t('savePhoto.usernamePlaceholder')}
          placeholderTextColor={theme.muted}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>{t('savePhoto.name')}</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={t('savePhoto.namePlaceholder')}
          placeholderTextColor={theme.muted}
          style={styles.input}
        />

        <Text style={styles.label}>{t('savePhoto.description')}</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder={t('savePhoto.descriptionPlaceholder')}
          placeholderTextColor={theme.muted}
          style={[styles.input, styles.inputMultiline]}
          multiline
        />

        <Text style={styles.label}>{t('savePhoto.tags')}</Text>
        <TextInput
          value={tagsText}
          onChangeText={setTagsText}
          placeholder={t('savePhoto.tagsPlaceholder')}
          placeholderTextColor={theme.muted}
          style={styles.input}
          autoCapitalize="none"
        />

        <Text style={styles.hint}>{t('savePhoto.hint')}</Text>
        {PRIVACY_POLICY_URL ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(PRIVACY_POLICY_URL)}
            hitSlop={8}
          >
            <Text style={styles.privacyLink}>{t('savePhoto.privacyPolicy')}</Text>
          </Pressable>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('savePhoto.submitA11y')}
          onPress={() => void onSave()}
          disabled={saving || savingLocal}
          style={({ pressed }) => [
            styles.saveButton,
            saving || savingLocal ? styles.saveButtonDisabled : null,
            pressed && !(saving || savingLocal) ? styles.saveButtonPressed : null,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.saveButtonText}>{t('savePhoto.submit')}</Text>
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('savePhoto.saveLocalA11y')}
          onPress={() => void onSaveLocalOnly()}
          disabled={saving || savingLocal}
          style={({ pressed }) => [
            styles.saveLocalButton,
            saving || savingLocal ? styles.saveButtonDisabled : null,
            pressed && !(saving || savingLocal) ? styles.saveLocalButtonPressed : null,
          ]}
        >
          {savingLocal ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveLocalButtonText}>{t('savePhoto.saveLocal')}</Text>
          )}
        </Pressable>
      </ScrollView>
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
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, gap: 10, paddingTop: 8 },
  thumbWrap: {
    height: 180,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#050505',
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: '100%', height: '100%' },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  hexSwatch: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  hexLabel: { color: theme.softText, fontSize: 14, fontWeight: '700' },
  label: { color: theme.softText, fontSize: 12, fontWeight: '800', marginTop: 4 },
  input: {
    backgroundColor: theme.panel,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    color: theme.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: '600',
  },
  inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
  hint: { color: theme.muted, fontSize: 12, fontWeight: '600', marginTop: 8, lineHeight: 18 },
  privacyLink: {
    color: theme.softText,
    fontSize: 12,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  saveButton: {
    marginTop: 12,
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonPressed: { opacity: 0.92 },
  saveButtonText: { color: '#000', fontSize: 17, fontWeight: '900' },
  saveLocalButton: {
    marginTop: 10,
    minHeight: 48,
    borderRadius: 14,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveLocalButtonPressed: { opacity: 0.88 },
  saveLocalButtonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
