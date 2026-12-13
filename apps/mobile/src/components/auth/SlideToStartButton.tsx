import { Ionicons } from '@expo/vector-icons';
import { useRef } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import type { GlobalPalette } from '../../theme/palette';
import { useTheme, useThemedStyles } from '../../theme/ThemeProvider';
import type { GlobalTypography } from '../../theme/typography';
import { GlassView } from '../GlassView';

interface SlideToStartButtonProps {
  label?: string;
  onComplete: () => void;
}

const THUMB_SIZE = 50;
const TRACK_PADDING = 5;

export function SlideToStartButton({
  label = 'Start',
  onComplete,
}: SlideToStartButtonProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const translateX = useRef(new Animated.Value(0)).current;
  const maxSlideRef = useRef(150);

  const handleLayout = (e: LayoutChangeEvent) => {
    const width = e.nativeEvent.layout.width;
    maxSlideRef.current = Math.max(40, width - THUMB_SIZE - TRACK_PADDING * 2);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 4,
      onPanResponderMove: (_, g) => {
        const clamped = Math.max(0, Math.min(maxSlideRef.current, g.dx));
        translateX.setValue(clamped);
      },
      onPanResponderRelease: (_, g) => {
        if (g.dx >= maxSlideRef.current * 0.65) {
          Animated.timing(translateX, {
            toValue: maxSlideRef.current,
            duration: 140,
            useNativeDriver: true,
          }).start(() => {
            translateX.setValue(0);
            onComplete();
          });
        } else {
          Animated.spring(translateX, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 6,
          }).start();
        }
      },
    })
  ).current;

  return (
    <Pressable
      onPress={onComplete}
      style={styles.pressWrap}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <GlassView variant="elevated" blur style={styles.track}>
        <View onLayout={handleLayout} style={styles.innerTrack}>
          <Animated.View
            {...panResponder.panHandlers}
            style={[styles.thumb, { transform: [{ translateX }] }]}
          >
            <Ionicons
              name="arrow-forward"
              size={18}
              color={palette.onSecondary}
            />
          </Animated.View>

          <Text style={styles.label}>{label}</Text>

          <View style={styles.chevrons}>
            <Ionicons
              name="chevron-forward"
              size={14}
              color={palette.textMuted}
            />
            <Ionicons
              name="chevron-forward"
              size={14}
              color={palette.textSecondary}
            />
            <Ionicons
              name="chevron-forward"
              size={14}
              color={palette.textPrimary}
            />
          </View>
        </View>
      </GlassView>
    </Pressable>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  pressWrap: {
    flex: 1,
  },
  track: {
    height: THUMB_SIZE + TRACK_PADDING * 2,
    borderRadius: 999,
    justifyContent: 'center' as const,
  },
  innerTrack: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: TRACK_PADDING,
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: 999,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    zIndex: 2,
  },
  label: {
    ...t.button,
    color: p.textPrimary,
    fontSize: 15,
  },
  chevrons: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingRight: 14,
  },
});

