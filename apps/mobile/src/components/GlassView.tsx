import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export type GlassVariant = 'card' | 'elevated' | 'pill' | 'bar';

interface GlassViewProps {
  children: ReactNode;
  variant?: GlassVariant;
  accent?: boolean;
  blur?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Reusable Tertiary Glass Morphism surface.
 * Uses `BlurView` when `blur` is enabled (modals, bottom bar) and
 * lightweight translucent glass for high-FPS scrollable lists.
 */
export function GlassView({
  children,
  variant = 'card',
  accent = false,
  blur = false,
  style,
}: GlassViewProps) {
  const { palette } = useTheme();

  const surfaceColor = accent
    ? palette.secondarySoft
    : variant === 'elevated'
      ? palette.glassElevated
      : variant === 'bar'
        ? palette.glassBar
        : palette.glassSurface;

  const borderColor = accent
    ? palette.secondaryBorder
    : variant === 'elevated'
      ? palette.glassBorderStrong
      : palette.glassBorder;

  const containerStyle: ViewStyle = {
    backgroundColor: surfaceColor,
    borderColor,
    borderWidth: 1,
    overflow: 'hidden',
  };

  if (blur && palette.glassMorphism.enabled) {
    return (
      <View style={[containerStyle, style]}>
        <BlurView
          intensity={palette.glassMorphism.blurIntensity}
          tint={palette.glassMorphism.blurTint}
          experimentalBlurMethod={
            Platform.OS === 'android' ? 'dimezisBlurView' : undefined
          }
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
    );
  }

  return <View style={[containerStyle, style]}>{children}</View>;
}

