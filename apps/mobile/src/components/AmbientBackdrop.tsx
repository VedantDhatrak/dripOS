import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/**
 * Root canvas combining Primary (Midnight Black) with subtle Secondary
 * (Electric Cobalt Blue) ambient depth so Glass Morphism surfaces refract
 * visible contrast without distracting from clothing photos.
 */
export function AmbientBackdrop({ children }: { children: ReactNode }) {
  const { palette } = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: palette.primary }]}>
      {palette.glassMorphism.enabled ? (
        <LinearGradient
          pointerEvents="none"
          colors={[
            palette.secondaryGlow,
            palette.primary,
            palette.secondarySoft,
          ]}
          locations={[0, 0.48, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});

