import type { ClothingItem, ListItemsQuery } from '@dripos/shared';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddItemSheet } from '../components/AddItemSheet';
import { ApiSettingsModal } from '../components/ApiSettingsModal';
import {
  CategoryFilterBar,
  type ClosetFilter,
} from '../components/CategoryFilterBar';
import { GarmentCard } from '../components/GarmentCard';
import { TagEditorModal } from '../components/TagEditorModal';
import { getApiSettings } from '../config/apiConfig';
import { useWardrobeItems } from '../hooks/useWardrobe';

export function ClosetScreen() {
  const [filter, setFilter] = useState<ClosetFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [addVisible, setAddVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ClothingItem | null>(null);

  const queryFilters = useMemo<Partial<ListItemsQuery>>(() => {
    const next: Partial<ListItemsQuery> = { limit: 40 };
    if (filter === 'laundry') {
      next.status = 'laundry';
    } else if (filter !== 'all') {
      next.category = filter;
    }
    if (searchQuery.trim().length > 0) {
      next.q = searchQuery.trim();
    }
    return next;
  }, [filter, searchQuery]);

  const { data, isLoading, isError, error, refetch, isRefetching } =
    useWardrobeItems(queryFilters);

  const items = data?.items ?? [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>DripOS Closet</Text>
          <Text style={styles.subtitle}>
            {data ? `${data.total} pieces` : 'Phase 1 • Smart Wardrobe'}
          </Text>
        </View>
        <Pressable
          onPress={() => setSettingsVisible(true)}
          style={styles.settingsBtn}
        >
          <Text style={styles.settingsText}>API</Text>
        </Pressable>
      </View>

      <TextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search by color, fabric, or name..."
        placeholderTextColor="#52525B"
        style={styles.searchInput}
      />

      <CategoryFilterBar selected={filter} onSelect={setFilter} />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color="#38BDF8" size="large" />
          <Text style={styles.infoText}>Loading wardrobe...</Text>
        </View>
      ) : isError ? (
        <View style={styles.centered}>
          <Text style={styles.errorTitle}>Cannot reach DripOS API</Text>
          <Text style={styles.infoText}>
            {error instanceof Error ? error.message : 'Network error'}
          </Text>
          <Text style={styles.urlHint}>{getApiSettings().baseUrl}</Text>
          <View style={styles.retryRow}>
            <Pressable onPress={() => void refetch()} style={styles.retryBtn}>
              <Text style={styles.retryText}>Retry</Text>
            </Pressable>
            <Pressable
              onPress={() => setSettingsVisible(true)}
              style={styles.configBtn}
            >
              <Text style={styles.configText}>Configure URL</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={2}
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          contentContainerStyle={styles.gridContent}
          renderItem={({ item }) => (
            <GarmentCard item={item} onPress={setEditingItem} />
          )}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Text style={styles.emptyTitle}>Your closet is empty</Text>
              <Text style={styles.infoText}>
                Tap "+ Add Garment" to snap or upload your first piece.
              </Text>
            </View>
          }
        />
      )}

      <Pressable onPress={() => setAddVisible(true)} style={styles.fab}>
        <Text style={styles.fabText}>+ Add Garment</Text>
      </Pressable>

      <AddItemSheet visible={addVisible} onClose={() => setAddVisible(false)} />
      <TagEditorModal
        item={editingItem}
        onClose={() => setEditingItem(null)}
      />
      <ApiSettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        onSaved={() => void refetch()}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0D',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginTop: 2,
  },
  settingsBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#17171C',
    borderWidth: 1,
    borderColor: '#27272F',
  },
  settingsText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 12,
  },
  searchInput: {
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#24242C',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
  },
  gridContent: {
    paddingHorizontal: 10,
    paddingBottom: 96,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    marginTop: 40,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },
  errorTitle: {
    color: '#F87171',
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },
  infoText: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  urlHint: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 6,
  },
  retryRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  retryBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: {
    color: '#09090B',
    fontWeight: '700',
  },
  configBtn: {
    backgroundColor: '#1E1E26',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#32323E',
  },
  configText: {
    color: '#F4F4F5',
    fontWeight: '600',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    backgroundColor: '#38BDF8',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    elevation: 6,
  },
  fabText: {
    color: '#09090B',
    fontWeight: '800',
    fontSize: 15,
  },
});

