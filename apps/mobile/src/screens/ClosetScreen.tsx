import { Ionicons } from '@expo/vector-icons';
import type { ClothingItem, ListItemsQuery } from '@dripos/shared';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiSettingsModal } from '../components/ApiSettingsModal';
import {
  CategoryFilterBar,
  type ClosetFilter,
} from '../components/CategoryFilterBar';
import { GarmentCard, type CardRect } from '../components/GarmentCard';
import { TagEditorModal } from '../components/TagEditorModal';
import { getApiSettings } from '../config/apiConfig';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useWardrobeItems } from '../hooks/useWardrobe';
import {
  SMOOTH_FLATLIST_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { ProfileScreen } from './ProfileScreen';

interface ClosetScreenProps {
  scrollToTopTrigger?: number;
}

const SESSION_SHUFFLE_SEED = Math.floor(Math.random() * 0x7fffffff);

function hashItemOrder(seed: number, id: string): number {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

function shuffleItemsForSession(list: readonly ClothingItem[]): ClothingItem[] {
  return [...list].sort(
    (a, b) =>
      hashItemOrder(SESSION_SHUFFLE_SEED, a.id) -
      hashItemOrder(SESSION_SHUFFLE_SEED, b.id)
  );
}

export function ClosetScreen({ scrollToTopTrigger = 0 }: ClosetScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { user } = useAuth();
  const { shuffleCloset } = usePreferences();
  const listRef = useRef<FlatList<ClothingItem>>(null);
  const [filter, setFilter] = useState<ClosetFilter>('all');

  const initials = (() => {
    const source = (user?.name || user?.email || 'DO').trim();
    const parts = source.split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
    }
    return source.slice(0, 2).toUpperCase();
  })();
  const [searchQuery, setSearchQuery] = useState('');
  const [profileVisible, setProfileVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [editingState, setEditingState] = useState<{
    item: ClothingItem;
    originRect: CardRect;
  } | null>(null);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const hasActiveFilter = filter !== 'all' || searchQuery.trim().length > 0;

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

  const items = useMemo(() => {
    const raw = data?.items ?? [];
    if (!shuffleCloset || raw.length <= 1) {
      return raw;
    }
    return shuffleItemsForSession(raw);
  }, [data?.items, shuffleCloset]);

  useEffect(() => {
    if (scrollToTopTrigger > 0) {
      listRef.current?.scrollToOffset({ offset: 0, animated: true });
    }
  }, [scrollToTopTrigger]);

  const handleSelectFilter = useCallback((nextFilter: ClosetFilter) => {
    setFilter(nextFilter);
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, []);

  const handleCardPress = useCallback(
    (pressedItem: ClothingItem, originRect: CardRect) => {
      setEditingState({ item: pressedItem, originRect });
    },
    []
  );

  const keyExtractor = useCallback((item: ClothingItem) => item.id, []);

  const renderGarmentItem = useCallback(
    ({ item }: { item: ClothingItem }) => (
      <GarmentCard item={item} onPress={handleCardPress} />
    ),
    [handleCardPress]
  );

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
            {data
              ? `${data.total} ${data.total === 1 ? 'piece' : 'pieces'}`
              : 'Smart Wardrobe'}
          </Text>
        </View>
        <Pressable
          onPress={() => setProfileVisible(true)}
          style={styles.profileBtn}
          accessibilityRole="button"
          accessibilityLabel="Open Profile"
        >
          <Text style={styles.profileInitials}>{initials}</Text>
        </Pressable>
      </View>

      <View
        style={[
          styles.searchWrap,
          searchFocused && styles.searchWrapFocused,
        ]}
      >
        <Ionicons
          name="search-outline"
          size={18}
          color={searchFocused ? palette.secondaryLight : palette.textMuted}
        />
        <TextInput
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by color, fabric, or name..."
          placeholderTextColor={palette.textMuted}
          returnKeyType="search"
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setSearchFocused(false)}
          style={styles.searchInput}
        />
        {searchQuery.length > 0 && (
          <Pressable
            onPress={() => setSearchQuery('')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons
              name="close-circle"
              size={18}
              color={palette.textMuted}
            />
          </Pressable>
        )}
      </View>

      <CategoryFilterBar selected={filter} onSelect={handleSelectFilter} />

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
          ref={listRef}
          {...SMOOTH_FLATLIST_PROPS}
          style={SMOOTH_WEB_SCROLL_STYLE}
          data={items}
          keyExtractor={keyExtractor}
          numColumns={2}
          refreshing={manualRefreshing}
          onRefresh={() => void handleManualRefresh()}
          contentContainerStyle={styles.gridContent}
          renderItem={renderGarmentItem}
          ListEmptyComponent={
            <View style={styles.centered}>
              <Ionicons
                name={hasActiveFilter ? 'search-outline' : 'shirt-outline'}
                size={32}
                color={palette.textMuted}
                style={styles.emptyIcon}
              />
              <Text style={styles.emptyTitle}>
                {hasActiveFilter
                  ? 'No matching pieces'
                  : 'Your closet is empty'}
              </Text>
              <Text style={styles.infoText}>
                {hasActiveFilter
                  ? 'Try clearing your search or switching category filters.'
                  : 'Tap "+" below to snap or upload your first piece.'}
              </Text>
              {hasActiveFilter && (
                <Pressable
                  onPress={() => {
                    setFilter('all');
                    setSearchQuery('');
                  }}
                  style={styles.clearFiltersBtn}
                >
                  <Text style={styles.clearFiltersText}>Clear Filters</Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}

      <TagEditorModal
        item={editingState?.item ?? null}
        originRect={editingState?.originRect ?? null}
        onClose={() => setEditingState(null)}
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
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
  },
  profileInitials: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 13,
  },
  searchWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  searchWrapFocused: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.glassElevated,
  },
  searchInput: {
    ...t.body,
    flex: 1,
    paddingVertical: 10,
    color: p.textPrimary,
    fontSize: 14,
  },
  gridContent: {
    paddingHorizontal: 10,
    paddingBottom: 112,
  },
  centered: {
    flex: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    padding: 28,
    marginTop: 40,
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
  clearFiltersBtn: {
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
  },
  clearFiltersText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 13,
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
});

