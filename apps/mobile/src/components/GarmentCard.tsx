import type { ClothingItem } from '@dripos/shared';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { getMediaSource } from '../lib/apiClient';

interface GarmentCardProps {
  item: ClothingItem;
  onPress: (item: ClothingItem) => void;
}

export function GarmentCard({ item, onPress }: GarmentCardProps) {
  const imagePath = item.media.thumbnailUrl ?? item.media.originalUrl;
  const isProcessing = item.ingestion.state === 'processing';
  const isFailed = item.ingestion.state === 'failed';
  const isLaundry = item.status === 'laundry';

  return (
    <Pressable onPress={() => onPress(item)} style={styles.card}>
      <View style={styles.imageWrapper}>
        <Image
          source={getMediaSource(imagePath)}
          style={styles.image}
          contentFit="cover"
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
          <View style={[styles.badge, styles.laundryBadge]}>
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
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    margin: 6,
    borderRadius: 14,
    backgroundColor: '#141418',
    borderWidth: 1,
    borderColor: '#24242C',
    overflow: 'hidden',
  },
  imageWrapper: {
    width: '100%',
    aspectRatio: 0.9,
    backgroundColor: '#1C1C22',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  processingBadge: {
    backgroundColor: 'rgba(14, 165, 233, 0.92)',
  },
  failedBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.92)',
  },
  laundryBadge: {
    backgroundColor: 'rgba(245, 158, 11, 0.92)',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  body: {
    padding: 10,
  },
  name: {
    color: '#F4F4F5',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  meta: {
    color: '#9CA3AF',
    fontSize: 12,
    textTransform: 'capitalize',
  },
});

