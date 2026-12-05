import type { ClothingItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { FlatList, Modal, Pressable, Text, View } from 'react-native';
import { useWardrobeItems } from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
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
  const styles = useThemedStyles(createStyles);
  const { data } = useWardrobeItems({ status: 'active', limit: 60 });
  const activeItems = (data?.items ?? []).filter(
    (item) => item.ingestion.state === 'ready'
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <GlassView variant="elevated" blur style={styles.sheet}>
          <Text style={styles.title}>Pick Anchor Pieces (Max 2)</Text>
          <Text style={styles.subtitle}>
            The stylist will build outfits around your selected items.
          </Text>

          <FlatList
            data={activeItems}
            keyExtractor={(item: ClothingItem) => item.id}
            style={styles.list}
            renderItem={({ item }) => {
              const selected = selectedIds.includes(item.id);
              return (
                <Pressable
                  onPress={() => onToggleId(item.id)}
                  style={[styles.row, selected && styles.rowSelected]}
                >
                  <Image
                    source={getMediaSource(
                      item.media.thumbnailUrl ?? item.media.originalUrl
                    )}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                  <View style={styles.info}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.meta}>
                      {item.category.replace('_', ' ')} • {item.tags.primaryColor}
                    </Text>
                  </View>
                  <Text style={styles.check}>{selected ? 'Selected' : 'Pick'}</Text>
                </Pressable>
              );
            }}
          />

          <Pressable onPress={onClose} style={styles.doneBtn}>
            <Text style={styles.doneText}>Done</Text>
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
  sheet: {
    maxHeight: '78%' as const,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderBottomWidth: 0,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  list: {
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 10,
    borderRadius: 12,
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
    borderRadius: 8,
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
  },
  check: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 12,
  },
  doneBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center' as const,
  },
  doneText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
});
