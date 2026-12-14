import { Ionicons } from '@expo/vector-icons';
import type { HydratedOutfitItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, Text, View, type ViewStyle } from 'react-native';
import { getMediaSource } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

interface CollageTileProps {
  item: HydratedOutfitItem;
  style?: ViewStyle;
}

function CollageTile({ item, style }: CollageTileProps) {
  const styles = useThemedStyles(createStyles);
  const hasCutout = Boolean(item.cutoutUrl);
  const imagePath = item.cutoutUrl ?? item.thumbnailUrl ?? item.originalUrl;
  return (
    <View style={[styles.tile, hasCutout && styles.tileCutout, style]}>
      <Image
        source={getMediaSource(imagePath)}
        style={styles.tileImage}
        contentFit={hasCutout ? 'contain' : 'cover'}
        transition={150}
      />
    </View>
  );
}

interface OutfitCollageCardProps {
  name: string;
  occasion: string;
  stylistNote: string;
  colorHarmonyNote?: string;
  hydratedItems: HydratedOutfitItem[];
  isSaved?: boolean;
  wornCount?: number;
  rating?: -1 | 0 | 1;
  onSave?: () => void;
  onWear?: () => void;
  onLike?: () => void;
  onDislike?: () => void;
  onDelete?: () => void;
  busy?: boolean;
}

export const OutfitCollageCard = memo(function OutfitCollageCard({
  name,
  occasion,
  stylistNote,
  colorHarmonyNote,
  hydratedItems,
  isSaved,
  wornCount,
  rating,
  onSave,
  onWear,
  onLike,
  onDislike,
  onDelete,
  busy,
}: OutfitCollageCardProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  const primaryItem =
    hydratedItems.find((i) =>
      ['one_piece', 'top', 'outerwear'].includes(i.slot)
    ) ?? hydratedItems[0];
  const secondaryItems = hydratedItems.filter((i) => i !== primaryItem);
  const rightStack = secondaryItems.slice(0, 2);

  return (
    <GlassView variant="card" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{name}</Text>
          <Text style={styles.occasion}>{occasion}</Text>
        </View>
        {typeof wornCount === 'number' && (
          <View style={styles.wornBadge}>
            <Text style={styles.wornText}>Worn {wornCount}x</Text>
          </View>
        )}
      </View>

      {primaryItem ? (
        <View style={styles.bentoGrid}>
          <CollageTile
            item={primaryItem}
            style={
              rightStack.length === 0
                ? styles.heroSingle
                : rightStack.length === 1
                  ? styles.heroHalf
                  : styles.heroBento
            }
          />
          {rightStack.length === 1 && (
            <CollageTile item={rightStack[0]} style={styles.heroHalf} />
          )}
          {rightStack.length >= 2 && (
            <View style={styles.rightCol}>
              <CollageTile item={rightStack[0]} style={styles.rightTile} />
              <CollageTile item={rightStack[1]} style={styles.rightTile} />
            </View>
          )}
        </View>
      ) : null}

      <Text style={styles.note}>{stylistNote}</Text>
      {colorHarmonyNote ? (
        <View style={styles.harmonyPill}>
          <Text style={styles.colorNote}>{colorHarmonyNote}</Text>
          <View style={styles.harmonyDots}>
            <View
              style={[styles.dot, { backgroundColor: palette.secondary }]}
            />
            <View
              style={[styles.dot, { backgroundColor: palette.secondaryLight }]}
            />
            <View
              style={[styles.dot, { backgroundColor: palette.tertiary }]}
            />
          </View>
        </View>
      ) : null}

      <View style={styles.actions}>
        {onSave && (
          <Pressable
            disabled={busy || isSaved}
            onPress={onSave}
            style={[styles.primaryBtn, isSaved && styles.savedBtn]}
          >
            <Ionicons
              name={isSaved ? 'checkmark' : 'bookmark-outline'}
              size={15}
              color={isSaved ? palette.secondaryLight : palette.onSecondary}
            />
            <Text style={[styles.primaryText, isSaved && styles.savedText]}>
              {isSaved ? 'Saved' : 'Save Fit'}
            </Text>
          </Pressable>
        )}

        {onWear && (
          <Pressable
            disabled={busy}
            onPress={onWear}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryText}>Log Wear</Text>
          </Pressable>
        )}

        {(onLike || onDislike || onDelete) && (
          <View style={styles.secondaryActions}>
            {onLike && (
              <Pressable
                disabled={busy}
                onPress={onLike}
                style={[styles.iconBtn, rating === 1 && styles.likedBtn]}
                accessibilityRole="button"
                accessibilityLabel="Like outfit"
              >
                <Ionicons
                  name={rating === 1 ? 'heart' : 'heart-outline'}
                  size={17}
                  color={rating === 1 ? palette.danger : palette.textPrimary}
                />
              </Pressable>
            )}

            {onDislike && (
              <Pressable
                disabled={busy}
                onPress={onDislike}
                style={[styles.iconBtn, rating === -1 && styles.dislikedBtn]}
                accessibilityRole="button"
                accessibilityLabel="Dislike outfit"
              >
                <Ionicons
                  name={rating === -1 ? 'thumbs-down' : 'thumbs-down-outline'}
                  size={16}
                  color={
                    rating === -1 ? palette.danger : palette.textSecondary
                  }
                />
              </Pressable>
            )}

            {onDelete && (
              <Pressable
                disabled={busy}
                onPress={onDelete}
                style={styles.deleteBtn}
                accessibilityRole="button"
                accessibilityLabel="Delete outfit"
              >
                <Ionicons
                  name="trash-outline"
                  size={16}
                  color={palette.danger}
                />
              </Pressable>
            )}
          </View>
        )}
      </View>
    </GlassView>
  );
});

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  card: {
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'flex-start' as const,
    marginBottom: 12,
    gap: 8,
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
  },
  occasion: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 12,
    marginTop: 2,
  },
  wornBadge: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  wornText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 11,
  },
  bentoGrid: {
    flexDirection: 'row' as const,
    gap: 8,
    marginBottom: 12,
  },
  tile: {
    borderRadius: 14,
    overflow: 'hidden' as const,
    backgroundColor: p.primaryElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  tileCutout: {
    backgroundColor: p.glassSurface,
    padding: 8,
  },
  tileImage: {
    width: '100%' as const,
    height: '100%' as const,
  },
  heroSingle: {
    flex: 1,
    height: 220,
  },
  heroHalf: {
    flex: 1,
    height: 196,
  },
  heroBento: {
    flex: 1.45,
    height: 224,
  },
  rightCol: {
    flex: 1,
    gap: 8,
    height: 224,
  },
  rightTile: {
    flex: 1,
  },
  note: {
    ...t.body,
    color: p.textPrimary,
    fontSize: 13,
    lineHeight: 19,
  },
  harmonyPill: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
    gap: 8,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 10,
  },
  colorNote: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 11,
  },
  harmonyDots: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 999,
  },
  actions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginTop: 14,
  },
  secondaryActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 999,
  },
  savedBtn: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  primaryText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 14,
  },
  savedText: {
    color: p.secondaryLight,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  likedBtn: {
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  dislikedBtn: {
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});
