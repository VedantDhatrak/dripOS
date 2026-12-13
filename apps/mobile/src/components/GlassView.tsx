import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
 * Reusable Smoked Glass Morphism surface.
 * Combines a high-contrast smoked base (preventing ugly text/photo bleed-through
 * on Android modals) with a subtle top specular sheen and optional native iOS blur.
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
    ...(variant === 'elevated'
      ? {
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: 0.45,
          shadowRadius: 24,
          elevation: 16,
        }
      : null),
  };

  const showSheen =
    palette.glassMorphism.enabled &&
    (variant === 'elevated' || variant === 'card');

  const sheenOverlay = showSheen ? (
    <LinearGradient
      pointerEvents="none"
      colors={[palette.glassInnerHighlight, 'transparent']}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 0.45 }}
      style={StyleSheet.absoluteFill}
    />
  ) : null;

  if (blur && palette.glassMorphism.enabled && Platform.OS === 'ios') {
    return (
      <View style={[containerStyle, style]}>
        <BlurView
          intensity={palette.glassMorphism.blurIntensity}
          tint={palette.glassMorphism.blurTint}
          style={StyleSheet.absoluteFill}
        />
        {sheenOverlay}
        {children}
      </View>
    );
  }

  return (
    <View style={[containerStyle, style]}>
      {sheenOverlay}
      {children}
    </View>
  );
}

