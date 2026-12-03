import type { HydratedOutfitItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getMediaSource } from '../lib/apiClient';

interface CollageTileProps {
  item: HydratedOutfitItem;
  size?: 'large' | 'small';
}

function CollageTile({ item, size = 'large' }: CollageTileProps) {
  const imagePath = item.thumbnailUrl ?? item.originalUrl;
  return (
    <View style={[styles.tile, size === 'small' && styles.tileSmall]}>
      <Image
        source={getMediaSource(imagePath)}
        style={styles.tileImage}
        contentFit="cover"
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
  const upperSlots = hydratedItems.filter((i) =>
    ['outerwear', 'top', 'one_piece'].includes(i.slot)
  );
  const lowerSlots = hydratedItems.filter((i) =>
    ['bottom', 'footwear', 'accessory'].includes(i.slot)
  );

  return (
    <View style={styles.card}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#141418',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#25252E',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  occasion: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  wornBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  wornText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  collage: {
    gap: 8,
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  tile: {
    flex: 1,
    height: 150,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1C1C23',
  },
  tileSmall: {
    height: 118,
  },
  tileImage: {
    width: '100%',
    height: '100%',
  },
  tileOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(9, 9, 11, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  tileSlot: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  tileName: {
    color: '#F4F4F5',
    fontSize: 12,
    fontWeight: '600',
  },
  note: {
    color: '#E4E4E7',
    fontSize: 13,
    lineHeight: 19,
  },
  colorNote: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  primaryBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  savedBtn: {
    backgroundColor: '#1E3A5F',
  },
  primaryText: {
    color: '#09090B',
    fontWeight: '700',
    fontSize: 13,
  },
  iconBtn: {
    backgroundColor: '#1E1E26',
    borderWidth: 1,
    borderColor: '#30303B',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  likedBtn: {
    borderColor: '#22C55E',
    backgroundColor: '#14532D',
  },
  dislikedBtn: {
    borderColor: '#EF4444',
    backgroundColor: '#7F1D1D',
  },
  iconText: {
    color: '#F4F4F5',
    fontSize: 13,
    fontWeight: '600',
  },
  deleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  deleteText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
  },
});

