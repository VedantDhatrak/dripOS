import { Platform, type ScrollViewProps, type ViewStyle } from 'react-native';

/**
 * Shared scroll configuration tuned for smooth 60fps momentum scrolling
 * across iOS, Android, and Expo Web.
 */
export const SMOOTH_SCROLL_VIEW_PROPS = {
  showsVerticalScrollIndicator: false,
  decelerationRate: 'normal' as const,
  bounces: true,
  overScrollMode: 'always' as const,
  scrollEventThrottle: 16,
  keyboardDismissMode: 'on-drag' as const,
  keyboardShouldPersistTaps: 'handled' as const,
  nestedScrollEnabled: true,
} satisfies Partial<ScrollViewProps>;

/**
 * Shared horizontal scroll configuration for chip bars and carousels.
 */
export const SMOOTH_HORIZONTAL_SCROLL_PROPS = {
  horizontal: true,
  showsHorizontalScrollIndicator: false,
  decelerationRate: 'normal' as const,
  bounces: true,
  overScrollMode: 'never' as const,
  scrollEventThrottle: 16,
  keyboardShouldPersistTaps: 'handled' as const,
  nestedScrollEnabled: true,
} satisfies Partial<ScrollViewProps>;

/**
 * Shared FlatList props combining smooth scroll physics with balanced
 * virtualization parameters to avoid frame drops during fast flings.
 */
export const SMOOTH_FLATLIST_PROPS = {
  ...SMOOTH_SCROLL_VIEW_PROPS,
  removeClippedSubviews: Platform.OS === 'android',
  initialNumToRender: 10,
  maxToRenderPerBatch: 8,
  windowSize: 7,
  updateCellsBatchingPeriod: 30,
} as const;

/**
 * Enables native CSS smooth scrolling on Expo Web without affecting native.
 */
export const SMOOTH_WEB_SCROLL_STYLE: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ scrollBehavior: 'smooth' } as unknown as ViewStyle)
    : undefined;

