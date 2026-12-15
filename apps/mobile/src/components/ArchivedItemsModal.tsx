import { Ionicons } from '@expo/vector-icons';
import type { ClothingItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDialog } from '../context/DialogContext';
import {
  useArchivedItems,
  useDeleteGarment,
  useUpdateGarment,
} from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';
import {
  SMOOTH_FLATLIST_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { AmbientBackdrop } from './AmbientBackdrop';
import { GlassView } from './GlassView';

interface ArchivedItemsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function ArchivedItemsModal({
  visible,
  onClose,
}: ArchivedItemsModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const { data, isLoading, isRefetching, refetch } = useArchivedItems();
  const updateGarment = useUpdateGarment();
  const deleteGarment = useDeleteGarment();

  const items = data?.items ?? [];
  const busy = updateGarment.isPending || deleteGarment.isPending;

  const handleRestore = useCallback(
    async (item: ClothingItem) => {
      try {
        await updateGarment.mutateAsync({
          id: item.id,
          patch: { status: 'active' },
        });
      } catch (err) {
        alert(
          'Restore Failed',
          err instanceof Error ? err.message : 'Unable to restore garment',
          undefined,
          'error'
        );
      }
    },
    [alert, updateGarment]
  );

  const handleDelete = useCallback(
    (item: ClothingItem) => {
      alert(
        'Delete Permanently',
        `Permanently delete "${item.name}"? This cannot be undone.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => void deleteGarment.mutateAsync(item.id),
          },
        ],
        'warning'
      );
    },
    [alert, deleteGarment]
  );

  const keyExtractor = useCallback((item: ClothingItem) => item.id, []);

  const renderItem = useCallback(
    ({ item }: { item: ClothingItem }) => {
      const hasCutout = Boolean(item.media.cutoutUrl);
      const imagePath =
        item.media.cutoutUrl ??
        item.media.thumbnailUrl ??
        item.media.originalUrl;

      return (
        <GlassView variant="card" style={styles.rowCard}>
          <View style={[styles.thumbWrap, hasCutout && styles.thumbWrapCutout]}>
            <Image
              source={getMediaSource(imagePath)}
              style={styles.thumb}
              contentFit={hasCutout ? 'contain' : 'cover'}
            />
          </View>

          <View style={styles.info}>
            <Text numberOfLines={1} style={styles.name}>
              {item.name}
            </Text>
            <Text numberOfLines={1} style={styles.meta}>
              {item.category.replace('_', ' ')} • {item.tags.primaryColor}
            </Text>
          </View>

          <Pressable
            disabled={busy}
            onPress={() => void handleRestore(item)}
            style={styles.restoreBtn}
            accessibilityRole="button"
            accessibilityLabel={`Restore ${item.name}`}
          >
            <Ionicons
              name="arrow-undo-outline"
              size={14}
              color={palette.secondaryLight}
            />
            <Text style={styles.restoreText}>Restore</Text>
          </Pressable>

          <Pressable
            disabled={busy}
            onPress={() => handleDelete(item)}
            style={styles.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.name}`}
          >
            <Ionicons name="trash-outline" size={16} color={palette.danger} />
          </Pressable>
        </GlassView>
      );
    },
    [busy, handleDelete, handleRestore, palette.danger, palette.secondaryLight, styles]
  );

  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <AmbientBackdrop>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.topBar}>
            <Pressable
              onPress={onClose}
              style={styles.backBtn}
              accessibilityRole="button"
              accessibilityLabel="Back to Profile"
            >
              <Ionicons
                name="arrow-back"
                size={20}
                color={palette.textPrimary}
              />
            </Pressable>
            <Text style={styles.screenTitle}>Archived Items</Text>
            <View style={styles.topSpacer} />
          </View>

          {isLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator color={palette.secondaryLight} size="large" />
            </View>
          ) : (
            <FlatList
              {...SMOOTH_FLATLIST_PROPS}
              style={SMOOTH_WEB_SCROLL_STYLE}
              data={items}
              keyExtractor={keyExtractor}
              refreshing={isRefetching}
              onRefresh={() => void refetch()}
              contentContainerStyle={styles.listContent}
              renderItem={renderItem}
              ListEmptyComponent={
                <View style={styles.centered}>
                  <Ionicons
                    name="archive-outline"
                    size={34}
                    color={palette.textMuted}
                    style={styles.emptyIcon}
                  />
                  <Text style={styles.emptyTitle}>No archived garments</Text>
                  <Text style={styles.emptySub}>
                    Items you archive from your Closet appear here so you can
                    restore them anytime.
                  </Text>
                </View>
              }
            />
          )}
        </SafeAreaView>
      </AmbientBackdrop>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  screenTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
  },
  topSpacer: {
    width: 40,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 40,
  },
  rowCard: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
  },
  thumbWrap: {
    width: 54,
    height: 54,
    borderRadius: 12,
    backgroundColor: p.primaryElevated,
    overflow: 'hidden' as const,
  },
  thumbWrapCutout: {
    backgroundColor: p.glassSurface,
    padding: 4,
  },
  thumb: {
    width: '100%' as const,
    height: '100%' as const,
  },
  info: {
    flex: 1,
  },
  name: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 15,
  },
  meta: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
    marginTop: 2,
    textTransform: 'capitalize' as const,
  },
  restoreBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
  },
  restoreText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 12,
  },
  deleteBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: p.dangerSoft,
    borderWidth: 1,
    borderColor: p.dangerBorder,
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: 32,
    marginTop: 48,
  },
  emptyIcon: {
    marginBottom: 10,
  },
  emptyTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 17,
    marginBottom: 6,
  },
  emptySub: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
    lineHeight: 19,
  },
});

