import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import {
  deleteSavedColor,
  listSavedColors,
  type SavedColor,
} from '../services/savedColorsService';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ColorList'>;

export function ColorListScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<SavedColor[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    const result = await listSavedColors();
    if (isRefresh) setRefreshing(false);
    else setLoading(false);
    if (!result.ok) {
      setError(t(result.messageKey));
      setItems([]);
      return;
    }
    setItems(result.items);
  }, [t]);

  useFocusEffect(
    useCallback(() => {
      void load(false);
    }, [load]),
  );

  const onRefresh = useCallback(() => {
    void load(true);
  }, [load]);

  const confirmDelete = (item: SavedColor) => {
    Alert.alert(t('colorList.deleteConfirmTitle'), t('colorList.deleteConfirmMessage', { name: item.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => void doDelete(item.id),
      },
    ]);
  };

  const doDelete = async (id: number) => {
    setDeletingId(id);
    const ok = await deleteSavedColor(id);
    setDeletingId(null);
    if (ok) {
      setItems((prev) => prev.filter((c) => c.id !== id));
    } else {
      Alert.alert(t('colorList.deleteFailedTitle'), t('colorList.deleteFailedBody'));
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          onPress={() => navigation.goBack()}
          hitSlop={12}
          style={styles.backPill}
        >
          <Text style={styles.backText}>{t('common.back')}</Text>
        </Pressable>
        <Text style={styles.title}>{t('colorList.title')}</Text>
        <View style={styles.backPlaceholder} />
      </View>

      <View style={styles.body}>
        {loading && !refreshing ? (
          <View style={styles.centered}>
            <ActivityIndicator color={theme.text} size="large" />
            <Text style={styles.loadingText}>{t('colorList.loading')}</Text>
          </View>
        ) : null}

        {error && !loading ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('colorList.retryA11y')}
              onPress={() => void load(false)}
              style={styles.retryButton}
            >
              <Text style={styles.retryButtonText}>{t('common.retry')}</Text>
            </Pressable>
          </View>
        ) : null}

        {!loading && !error ? (
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: 8 },
              items.length === 0 ? styles.listEmpty : null,
            ]}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />
            }
            ListEmptyComponent={
              <Text style={styles.emptyText}>{t('colorList.empty')}</Text>
            }
            renderItem={({ item }) => (
              <View style={styles.row}>
                <View style={[styles.swatch, { backgroundColor: item.hex }]} />
                <View style={styles.rowMeta}>
                  <Text style={styles.rowName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.rowHex}>{item.hex}</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('colorList.deleteA11y', { name: item.name })}
                  onPress={() => confirmDelete(item)}
                  disabled={deletingId === item.id}
                  style={styles.deleteBtn}
                  hitSlop={8}
                >
                  {deletingId === item.id ? (
                    <ActivityIndicator color={theme.muted} size="small" />
                  ) : (
                    <Text style={styles.deleteBtnText}>{t('common.delete')}</Text>
                  )}
                </Pressable>
              </View>
            )}
          />
        ) : null}
      </View>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('colorList.captureColorA11y')}
          accessibilityHint={t('colorList.captureColorHint')}
          onPress={() => navigation.navigate('Camera', { intent: 'save' })}
          style={({ pressed }) => [styles.captureBtn, pressed ? styles.captureBtnPressed : null]}
        >
          <Text style={styles.captureBtnText}>{t('colorList.captureColor')}</Text>
        </Pressable>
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
    paddingBottom: 12,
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
  title: { color: '#fff', fontWeight: '900', fontSize: 18 },
  body: { flex: 1 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: { color: theme.muted, fontWeight: '600' },
  errorBox: {
    flex: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  errorText: { color: '#ffb4b4', textAlign: 'center', fontWeight: '600', fontSize: 15 },
  retryButton: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  retryButtonText: { color: '#000', fontWeight: '800', fontSize: 15 },
  listContent: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  listEmpty: { flexGrow: 1, justifyContent: 'center' },
  emptyText: { color: theme.muted, textAlign: 'center', fontSize: 15, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: theme.cardBg,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  rowMeta: { flex: 1, gap: 4 },
  rowName: { color: theme.text, fontSize: 16, fontWeight: '800' },
  rowHex: { color: theme.softText, fontSize: 14, fontWeight: '700' },
  deleteBtn: { paddingVertical: 8, paddingHorizontal: 4, minWidth: 56, alignItems: 'center' },
  deleteBtnText: { color: '#ff6b6b', fontWeight: '800', fontSize: 14 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: theme.cardBorder,
    backgroundColor: theme.panel,
  },
  captureBtn: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captureBtnPressed: { opacity: 0.92 },
  captureBtnText: { color: '#000', fontSize: 17, fontWeight: '900' },
});
