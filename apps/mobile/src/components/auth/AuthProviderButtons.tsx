import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, Text, View } from 'react-native';
import type { GlobalPalette } from '../../theme/palette';
import { useTheme, useThemedStyles } from '../../theme/ThemeProvider';
import type { GlobalTypography } from '../../theme/typography';

const PROVIDERS = [
  { id: 'google', label: 'Google', icon: 'logo-google' as const },
  { id: 'apple', label: 'Apple', icon: 'logo-apple' as const },
  { id: 'instagram', label: 'Instagram', icon: 'logo-instagram' as const },
  { id: 'github', label: 'GitHub', icon: 'logo-github' as const },
];

export function AuthProviderButtons() {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);

  const handlePress = (label: string) => {
    Alert.alert(
      `${label} Sign-In`,
      'Social OAuth providers will be connected in Part-B (Backend). Use Email & Password above to preview the app.'
    );
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.caption}>or Sign In with</Text>
      <View style={styles.row}>
        {PROVIDERS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => handlePress(p.label)}
            style={styles.circleBtn}
          >
            <Ionicons name={p.icon} size={20} color={palette.textPrimary} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  wrap: {
    alignItems: 'center' as const,
    marginTop: 28,
  },
  caption: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row' as const,
    gap: 14,
  },
  circleBtn: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});

