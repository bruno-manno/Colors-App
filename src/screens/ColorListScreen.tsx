import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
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
  deleteSavedEntry,
  listSavedColorsWithServer,
  submitPendingPhotoCapture,
  type SavedColor,
} from '../services/savedColorsService';
import { sessionService } from '../services/sessionService';
import { theme } from '../utils/theme';

type Props = NativeStackScreenProps<RootStackParamList, 'ColorList'>;

type ListFilter = 'all' | 'logged' | 'pending';

function isPendingPhoto(item: SavedColor): boolean {
  return item.source === 'photo' && item.serverCaptureId == null;
}

function isLoggedPhoto(item: SavedColor): boolean {
  return item.source === 'photo' && item.serverCaptureId != null;
}

export function ColorListScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<SavedColor[]>([]);
  const [listFilter, setListFilter] = useState<ListFilter>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  const hasPhotoRows = useMemo(() => items.some((i) => i.source === 'photo'), [items]);

  const visibleItems = useMemo(() => {
    if (listFilter === 'all') return items;
    if (listFilter === 'pending') return items.filter(isPendingPhoto);
    return items.filter((item) => item.source !== 'photo' || isLoggedPhoto(item));
  }, [items, listFilter]);

  const emptyMessage = useMemo(() => {
    if (items.length === 0) return t('colorList.empty');
    if (visibleItems.length > 0) return t('colorList.empty');
    if (listFilter === 'pending') return t('colorList.emptyPending');
    return t('colorList.emptyLoggedFilter');
  }, [items.length, visibleItems.length, listFilter, t]);

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    const result = await listSavedColorsWithServer();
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
        onPress: () => void doDelete(item),
      },
    ]);
  };

  const doDelete = async (item: SavedColor) => {
    setDeletingId(item.id);
    const ok = await deleteSavedEntry(item);
    setDeletingId(null);
    if (ok) {
      setItems((prev) => prev.filter((c) => c.id !== item.id));
    } else {
      Alert.alert(t('colorList.deleteFailedTitle'), t('colorList.deleteFailedBody'));
    }
  };

  const doSubmit = async (item: SavedColor) => {
    if (!isPendingPhoto(item)) return;
    setSubmittingId(item.id);
    const res = await submitPendingPhotoCapture(item.id);
    setSubmittingId(null);
    if (!res.ok) {
      Alert.alert(t('colorList.submitFailedTitle'), res.message);
      return;
    }
    setItems((prev) =>
      prev.map((c) =>
        c.id === item.id
          ? {
              ...c,
              serverCaptureId: res.serverCaptureId,
              submittedAt: new Date().toISOString(),
            }
          : c,
      ),
    );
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
          <>
            {hasPhotoRows ? (
              <View
                style={styles.filterRow}
                accessibilityRole="tablist"
                accessibilityLabel={t('colorList.filterA11y')}
              >
                {(['all', 'logged', 'pending'] as const).map((key) => (
                  <Pressable
                    key={key}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: listFilter === key }}
                    onPress={() => setListFilter(key)}
                    style={[styles.filterChip, listFilter === key ? styles.filterChipActive : null]}
                  >
                    <Text
                      style={[styles.filterChipText, listFilter === key ? styles.filterChipTextActive : null]}
                    >
                      {key === 'all'
                        ? t('colorList.filterAll')
                        : key === 'logged'
                          ? t('colorList.filterLogged')
                          : t('colorList.filterPending')}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <FlatList
              data={visibleItems}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: 8 },
                visibleItems.length === 0 ? styles.listEmpty : null,
              ]}
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />
              }
              ListEmptyComponent={<Text style={styles.emptyText}>{emptyMessage}</Text>}
              renderItem={({ item }) => (
                <View style={styles.row}>
                  {item.source === 'photo' && item.photoLocalUri ? (
                    <Image source={{ uri: item.photoLocalUri }} style={styles.thumb} />
                  ) : (
                    <View style={[styles.swatch, { backgroundColor: item.hex }]} />
                  )}
                  <View style={styles.rowMeta}>
                    <View style={styles.nameRow}>
                      <Text style={styles.rowName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {item.source === 'photo' ? (
                        <Text style={styles.badge}>
                          {isLoggedPhoto(item)
                            ? t('colorList.photoBadgeLogged')
                            : t('colorList.photoBadgePending')}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.rowHex}>{item.hex}</Text>
                    {item.tags && item.tags.length > 0 ? (
                      <Text style={styles.rowTags} numberOfLines={2}>
                        {t('colorList.tagsLine', { tags: item.tags.join(', ') })}
                      </Text>
                    ) : null}
                    {item.description ? (
                      <Text style={styles.rowDescription} numberOfLines={4}>
                        {item.description}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.rowActions}>
                    {isPendingPhoto(item) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t('colorList.submitA11y')}
                        onPress={() => void doSubmit(item)}
                        disabled={submittingId === item.id || deletingId === item.id}
                        style={styles.submitBtn}
                        hitSlop={6}
                      >
                        {submittingId === item.id ? (
                          <ActivityIndicator color={theme.text} size="small" />
                        ) : (
                          <Text style={styles.submitBtnText}>{t('colorList.submitToServer')}</Text>
                        )}
                      </Pressable>
                    ) : null}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('colorList.deleteA11y', { name: item.name })}
                      onPress={() => confirmDelete(item)}
                      disabled={deletingId === item.id || submittingId === item.id}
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
                </View>
              )}
            />
          </>
        ) : null}
      </View>

      <View style={[styles.footer, { paddingBottom: 12 + insets.bottom }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('colorList.captureColorA11y')}
          accessibilityHint={t('colorList.captureColorHint')}
          onPress={() => {
            sessionService.reset();
            navigation.navigate('Camera', { intent: 'compare' });
          }}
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
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 4,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  filterChipActive: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderColor: 'rgba(255,255,255,0.28)',
  },
  filterChipText: { color: theme.muted, fontSize: 13, fontWeight: '800' },
  filterChipTextActive: { color: '#fff' },
  listContent: { paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  listEmpty: { flexGrow: 1, justifyContent: 'center' },
  emptyText: { color: theme.muted, textAlign: 'center', fontSize: 15, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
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
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#111',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  rowMeta: { flex: 1, gap: 4, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  rowName: { color: theme.text, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  badge: {
    fontSize: 11,
    fontWeight: '900',
    color: theme.softText,
    backgroundColor: 'rgba(255,255,255,0.08)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  rowHex: { color: theme.softText, fontSize: 14, fontWeight: '700' },
  rowTags: { color: theme.muted, fontSize: 13, fontWeight: '600' },
  rowDescription: { color: theme.softText, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  rowActions: { alignItems: 'flex-end', gap: 8, paddingTop: 2 },
  submitBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#fff',
    minWidth: 72,
    alignItems: 'center',
  },
  submitBtnText: { color: '#000', fontWeight: '900', fontSize: 13 },
  deleteBtn: { paddingVertical: 6, paddingHorizontal: 4, minWidth: 56, alignItems: 'center' },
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
