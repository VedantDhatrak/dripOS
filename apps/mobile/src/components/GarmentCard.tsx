import type { ClothingItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { memo, type ComponentRef, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import { getMediaSource } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

export interface CardRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface GarmentCardProps {
  item: ClothingItem;
  onPress: (item: ClothingItem, rect: CardRect) => void;
}

export const GarmentCard = memo(function GarmentCard({
  item,
  onPress,
}: GarmentCardProps) {
  const styles = useThemedStyles(createStyles);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const hasCutout = Boolean(item.media.cutoutUrl);
  const imagePath =
    item.media.cutoutUrl ?? item.media.thumbnailUrl ?? item.media.originalUrl;
  const isProcessing = item.ingestion.state === 'processing';
  const isFailed = item.ingestion.state === 'failed';
  const isLaundry = item.status === 'laundry';

  const handlePress = () => {
    if (cardRef.current?.measureInWindow) {
      cardRef.current.measureInWindow(
        (x: number, y: number, width: number, height: number) => {
          onPress(item, { x, y, width, height });
        }
      );
    } else {
      onPress(item, { x: 24, y: 200, width: 160, height: 220 });
    }
  };

  return (
    <Pressable ref={cardRef} onPress={handlePress} style={styles.card}>
      <View
        style={[
          styles.imageWrapper,
          hasCutout && styles.imageWrapperCutout,
        ]}
      >
        <Image
          source={getMediaSource(imagePath)}
          style={styles.image}
          contentFit={hasCutout ? 'contain' : 'cover'}
          transition={180}
        />
        {isProcessing && (
          <View style={[styles.badge, styles.processingBadge]}>
            <Text style={styles.badgeText}>AI Tagging...</Text>
          </View>
        )}
        {isFailed && (
          <View style={[styles.badge, styles.failedBadge]}>
            <Text style={styles.badgeText}>Tag Failed</Text>
          </View>
        )}
        {isLaundry && (
          <View style={[styles.badgeRight, styles.laundryBadge]}>
            <Text style={styles.badgeText}>In Laundry</Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <Text numberOfLines={1} style={styles.name}>
          {item.name}
        </Text>
        <Text numberOfLines={1} style={styles.meta}>
          {item.category.replace('_', ' ')} • {item.tags.primaryColor}
        </Text>
      </View>
    </Pressable>
  );
});

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  card: {
    flex: 1,
    margin: 6,
    borderRadius: 14,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    overflow: 'hidden' as const,
  },
  imageWrapper: {
    width: '100%' as const,
    aspectRatio: 0.9,
    backgroundColor: p.primaryElevated,
  },
  imageWrapperCutout: {
    backgroundColor: p.glassSurface,
    padding: 10,
  },
  image: {
    width: '100%' as const,
    height: '100%' as const,
  },
  badge: {
    position: 'absolute' as const,
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeRight: {
    position: 'absolute' as const,
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  processingBadge: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  failedBadge: {
    backgroundColor: p.danger,
    borderColor: p.dangerBorder,
  },
  laundryBadge: {
    backgroundColor: p.warning,
    borderColor: p.warningBorder,
  },
  badgeText: {
    ...t.button,
    color: p.white,
    fontSize: 10,
  },
  body: {
    padding: 10,
  },
  name: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
    marginBottom: 2,
  },
  meta: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
    textTransform: 'capitalize' as const,
  },
});
