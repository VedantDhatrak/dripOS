import { Ionicons } from '@expo/vector-icons';
import type { ClothingItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { useWardrobeItems } from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';
import {
  SMOOTH_FLATLIST_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

interface AnchorPickerModalProps {
  visible: boolean;
  selectedIds: string[];
  onToggleId: (id: string) => void;
  onClose: () => void;
}

export function AnchorPickerModal({
  visible,
  selectedIds,
  onToggleId,
  onClose,
}: AnchorPickerModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { data } = useWardrobeItems({ status: 'active', limit: 60 });
  const activeItems = (data?.items ?? []).filter(
    (item) => item.ingestion.state === 'ready'
  );

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropDismiss} onPress={onClose} />
        <GlassView variant="elevated" blur style={styles.sheet}>
          <View style={styles.handleBar} />
          <View style={styles.headerRow}>
            <View style={styles.headerCopy}>
              <View style={styles.titleRow}>
                <Text style={styles.title}>Pick Anchor Pieces</Text>
                <View style={styles.countPill}>
                  <Text style={styles.countText}>{selectedIds.length}/2</Text>
                </View>
              </View>
              <Text style={styles.subtitle}>
                The stylist will build outfits around your selected items.
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <FlatList
            {...SMOOTH_FLATLIST_PROPS}
            data={activeItems}
            keyExtractor={(item: ClothingItem) => item.id}
            style={[styles.list, SMOOTH_WEB_SCROLL_STYLE]}
            renderItem={({ item }) => {
              const selected = selectedIds.includes(item.id);
              return (
                <Pressable
                  onPress={() => onToggleId(item.id)}
                  style={[styles.row, selected && styles.rowSelected]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                >
                  <Image
                    source={getMediaSource(
                      item.media.thumbnailUrl ?? item.media.originalUrl
                    )}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                  <View style={styles.info}>
                    <Text numberOfLines={1} style={styles.name}>
                      {item.name}
                    </Text>
                    <Text style={styles.meta}>
                      {item.category.replace('_', ' ')} • {item.tags.primaryColor}
                    </Text>
                  </View>
                  <Ionicons
                    name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                    size={22}
                    color={
                      selected ? palette.secondaryLight : palette.textMuted
                    }
                  />
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Ionicons
                  name="shirt-outline"
                  size={28}
                  color={palette.textMuted}
                />
                <Text style={styles.emptyText}>
                  No ready garments in your closet yet.
                </Text>
              </View>
            }
          />

          <Pressable
            onPress={onClose}
            style={styles.doneBtn}
            accessibilityRole="button"
            accessibilityLabel="Apply Anchors"
          >
            <Text style={styles.doneText}>
              {selectedIds.length > 0
                ? `Use ${selectedIds.length} Anchor${selectedIds.length > 1 ? 's' : ''}`
                : 'Done'}
            </Text>
          </Pressable>
        </GlassView>
      </View>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  backdrop: {
    flex: 1,
    backgroundColor: p.backdrop,
    justifyContent: 'flex-end' as const,
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '80%' as const,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    borderBottomWidth: 0,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 999,
    backgroundColor: p.glassBorderStrong,
    alignSelf: 'center' as const,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
    marginBottom: 12,
  },
  headerCopy: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 19,
  },
  countPill: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 11,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginTop: 4,
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  list: {
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 10,
    borderRadius: 14,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    marginBottom: 8,
    gap: 12,
  },
  rowSelected: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.secondarySoft,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: p.primaryElevated,
  },
  info: {
    flex: 1,
  },
  name: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
  },
  meta: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
    textTransform: 'capitalize' as const,
    marginTop: 2,
  },
  emptyWrap: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: 36,
    gap: 8,
  },
  emptyText: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
  },
  doneBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center' as const,
  },
  doneText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
});
