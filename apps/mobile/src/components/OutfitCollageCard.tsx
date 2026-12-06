import type { HydratedOutfitItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';
import { getMediaSource } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

interface CollageTileProps {
  item: HydratedOutfitItem;
  size?: 'large' | 'small';
}

function CollageTile({ item, size = 'large' }: CollageTileProps) {
  const styles = useThemedStyles(createStyles);
  const hasCutout = Boolean(item.cutoutUrl);
  const imagePath = item.cutoutUrl ?? item.thumbnailUrl ?? item.originalUrl;
  return (
    <View
      style={[
        styles.tile,
        size === 'small' && styles.tileSmall,
        hasCutout && styles.tileCutout,
      ]}
    >
      <Image
        source={getMediaSource(imagePath)}
        style={styles.tileImage}
        contentFit={hasCutout ? 'contain' : 'cover'}
        transition={150}
      />
      <View style={styles.tileOverlay}>
        <Text numberOfLines={1} style={styles.tileSlot}>
          {item.slot.replace('_', ' ')}
        </Text>
        <Text numberOfLines={1} style={styles.tileName}>
          {item.name}
        </Text>
      </View>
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

export function OutfitCollageCard({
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
  const styles = useThemedStyles(createStyles);
  const upperSlots = hydratedItems.filter((i) =>
    ['outerwear', 'top', 'one_piece'].includes(i.slot)
  );
  const lowerSlots = hydratedItems.filter((i) =>
    ['bottom', 'footwear', 'accessory'].includes(i.slot)
  );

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

      <View style={styles.collage}>
        {upperSlots.length > 0 && (
          <View style={styles.row}>
            {upperSlots.map((item) => (
              <CollageTile key={`${item.itemId}-${item.slot}`} item={item} />
            ))}
          </View>
        )}
        {lowerSlots.length > 0 && (
          <View style={styles.row}>
            {lowerSlots.map((item) => (
              <CollageTile
                key={`${item.itemId}-${item.slot}`}
                item={item}
                size="small"
              />
            ))}
          </View>
        )}
      </View>

      <Text style={styles.note}>{stylistNote}</Text>
      {colorHarmonyNote ? (
        <Text style={styles.colorNote}>Palette: {colorHarmonyNote}</Text>
      ) : null}

      <View style={styles.actions}>
        {onSave && (
          <Pressable
            disabled={busy || isSaved}
            onPress={onSave}
            style={[styles.primaryBtn, isSaved && styles.savedBtn]}
          >
            <Text style={styles.primaryText}>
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
            <Text style={styles.primaryText}>I Wore This</Text>
          </Pressable>
        )}

        {onLike && (
          <Pressable
            disabled={busy}
            onPress={onLike}
            style={[styles.iconBtn, rating === 1 && styles.likedBtn]}
          >
            <Text style={styles.iconText}>Like</Text>
          </Pressable>
        )}

        {onDislike && (
          <Pressable
            disabled={busy}
            onPress={onDislike}
            style={[styles.iconBtn, rating === -1 && styles.dislikedBtn]}
          >
            <Text style={styles.iconText}>Skip</Text>
          </Pressable>
        )}

        {onDelete && (
          <Pressable disabled={busy} onPress={onDelete} style={styles.deleteBtn}>
            <Text style={styles.deleteText}>Remove</Text>
          </Pressable>
        )}
      </View>
    </GlassView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  card: {
    borderRadius: 16,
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
    fontSize: 17,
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
  collage: {
    gap: 8,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row' as const,
    gap: 8,
  },
  tile: {
    flex: 1,
    height: 150,
    borderRadius: 12,
    overflow: 'hidden' as const,
    backgroundColor: p.primaryElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  tileSmall: {
    height: 118,
  },
  tileCutout: {
    backgroundColor: p.glassElevated,
    padding: 8,
    paddingBottom: 34,
  },
  tileImage: {
    width: '100%' as const,
    height: '100%' as const,
  },
  tileOverlay: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: p.backdrop,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tileSlot: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 10,
    textTransform: 'uppercase' as const,
  },
  tileName: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 12,
  },
  note: {
    ...t.body,
    color: p.textPrimary,
    fontSize: 13,
    lineHeight: 19,
  },
  colorNote: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    marginTop: 14,
  },
  primaryBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  savedBtn: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  primaryText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 13,
  },
  iconBtn: {
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorder,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  likedBtn: {
    borderColor: p.successBorder,
    backgroundColor: p.successSoft,
  },
  dislikedBtn: {
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  iconText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 13,
  },
  deleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  deleteText: {
    ...t.label,
    color: p.danger,
    fontSize: 13,
  },
});
