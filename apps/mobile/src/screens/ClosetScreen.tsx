import { Ionicons } from '@expo/vector-icons';
import type { ClothingItem, ListItemsQuery } from '@dripos/shared';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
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
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { ProfileScreen } from './ProfileScreen';

export function ClosetScreen() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [filter, setFilter] = useState<ClosetFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [addVisible, setAddVisible] = useState(false);
  const [profileVisible, setProfileVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<ClothingItem | null>(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);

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

  const { data, isLoading, isError, error, refetch } =
    useWardrobeItems(queryFilters);

  const items = data?.items ?? [];

  const handleManualRefresh = async () => {
    setManualRefreshing(true);
    try {
      await refetch();
    } finally {
      setManualRefreshing(false);
    }
  };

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
          onPress={() => setProfileVisible(true)}
          style={styles.profileBtn}
        >
          <Ionicons
            name="person-circle-outline"
            size={24}
            color={palette.secondaryLight}
          />
        </Pressable>
      </View>

      <TextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search by color, fabric, or name..."
        placeholderTextColor={palette.textMuted}
        style={styles.searchInput}
      />

      <CategoryFilterBar selected={filter} onSelect={setFilter} />

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={palette.secondaryLight} size="large" />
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
          refreshing={manualRefreshing}
          onRefresh={() => void handleManualRefresh()}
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
      <ProfileScreen
        visible={profileVisible}
        onClose={() => setProfileVisible(false)}
        onOpenApiSettings={() => setSettingsVisible(true)}
      />
      <ApiSettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        onSaved={() => void refetch()}
      />
    </SafeAreaView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    ...t.display,
    color: p.textPrimary,
    fontSize: 24,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  profileBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  searchInput: {
    ...t.body,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: p.textPrimary,
    fontSize: 14,
  },
  gridContent: {
    paddingHorizontal: 10,
    paddingBottom: 96,
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: 28,
    marginTop: 40,
  },
  emptyTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 17,
    marginBottom: 6,
  },
  errorTitle: {
    ...t.heading,
    color: p.danger,
    fontSize: 17,
    marginBottom: 6,
  },
  infoText: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
    marginTop: 6,
  },
  urlHint: {
    ...t.body,
    color: p.textMuted,
    fontSize: 12,
    marginTop: 6,
  },
  retryRow: {
    flexDirection: 'row' as const,
    gap: 10,
    marginTop: 16,
  },
  retryBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: {
    ...t.button,
    color: p.onSecondary,
  },
  configBtn: {
    backgroundColor: p.glassElevated,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: p.glassBorderStrong,
  },
  configText: {
    ...t.label,
    color: p.textPrimary,
  },
  fab: {
    position: 'absolute' as const,
    right: 20,
    bottom: 24,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    elevation: 6,
  },
  fabText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
});

