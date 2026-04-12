import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as FileSystem from 'expo-file-system/legacy';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { createPhotoCapture } from '../services/photosApi';
import { loadSavedUsername, saveUsernamePreference } from '../services/usernamePreference';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'SavePhotoCapture'>;

function guessMime(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function parseTags(raw: string): string[] {
  return raw
    .split(/[,#]/g)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function SavePhotoCaptureScreen({ route, navigation }: Props) {
  const { uri, sampledHex } = route.params;
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [saving, setSaving] = useState(false);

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

  const onSave = async () => {
    if (saving) return;
    const title = name.trim();
    if (!title) {
      Alert.alert('Name required', 'Enter a short name for this capture.');
      return;
    }
    const user = username.trim() || 'anonymous';
    setSaving(true);
    let imageBase64: string;
    try {
      imageBase64 = await FileSystem.readAsStringAsync(uri, {
        encoding: FileSystem.EncodingType.Base64,
      });
    } catch {
      setSaving(false);
      Alert.alert('Read failed', 'Could not read the image file. Try capturing again.');
      return;
    }
    if (!imageBase64 || imageBase64.length < 32) {
      setSaving(false);
      Alert.alert('Read failed', 'The image data looks empty.');
      return;
    }

    const res = await createPhotoCapture({
      username: user,
      name: title,
      description: description.trim(),
      tags: parseTags(tagsText),
      mimeType: guessMime(uri),
      imageBase64,
      sampledHex: sampledHex ?? null,
    });
    setSaving(false);
    if (!res.ok) {
      Alert.alert('Save failed', res.message);
      return;
    }
    await saveUsernamePreference(user);
    sessionService.reset();
    Alert.alert('Saved', 'Your photo was logged on the server.', [
      { text: 'OK', onPress: () => navigation.navigate('Home') },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.topBar, { paddingTop: 8 + insets.top }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.backPill}
        >
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Log photo</Text>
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
            <Text style={styles.hexLabel}>Sampled {sampledHex}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>Username</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder="Who is logging this?"
          placeholderTextColor={theme.muted}
          style={styles.input}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={styles.label}>Name</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Short title"
          placeholderTextColor={theme.muted}
          style={styles.input}
        />

        <Text style={styles.label}>Description</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Optional notes"
          placeholderTextColor={theme.muted}
          style={[styles.input, styles.inputMultiline]}
          multiline
        />

        <Text style={styles.label}>Tags</Text>
        <TextInput
          value={tagsText}
          onChangeText={setTagsText}
          placeholder="comma separated, e.g. wall, interior, beige"
          placeholderTextColor={theme.muted}
          style={styles.input}
          autoCapitalize="none"
        />

        <Text style={styles.hint}>
          The server stores the image bytes, metadata, sampled color (if any), and a timestamp.
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Submit photo log to server"
          onPress={() => void onSave()}
          disabled={saving}
          style={({ pressed }) => [
            styles.saveButton,
            saving ? styles.saveButtonDisabled : null,
            pressed && !saving ? styles.saveButtonPressed : null,
          ]}
        >
          {saving ? (
            <ActivityIndicator color="#000" />
          ) : (
            <Text style={styles.saveButtonText}>Submit to server</Text>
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
});
