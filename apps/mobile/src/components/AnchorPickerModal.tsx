import type { ClothingItem } from '@dripos/shared';
import { Image } from 'expo-image';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useWardrobeItems } from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';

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
  const { data } = useWardrobeItems({ status: 'active', limit: 60 });
  const activeItems = (data?.items ?? []).filter(
    (item) => item.ingestion.state === 'ready'
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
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
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '78%',
    backgroundColor: '#141418',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#27272F',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 4,
    marginBottom: 12,
  },
  list: {
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#1B1B22',
    borderWidth: 1,
    borderColor: '#27272F',
    marginBottom: 8,
    gap: 12,
  },
  rowSelected: {
    borderColor: '#38BDF8',
    backgroundColor: '#172536',
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#24242C',
  },
  info: {
    flex: 1,
  },
  name: {
    color: '#F4F4F5',
    fontSize: 14,
    fontWeight: '600',
  },
  meta: {
    color: '#9CA3AF',
    fontSize: 12,
    textTransform: 'capitalize',
  },
  check: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  doneBtn: {
    backgroundColor: '#38BDF8',
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneText: {
    color: '#09090B',
    fontWeight: '700',
    fontSize: 15,
  },
});

