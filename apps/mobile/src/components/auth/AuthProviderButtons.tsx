import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';
import { useDialog } from '../../context/DialogContext';
import type { GlobalPalette } from '../../theme/palette';
import { useTheme, useThemedStyles } from '../../theme/ThemeProvider';
import type { GlobalTypography } from '../../theme/typography';
import type { AuthMode } from './AuthWaveHeader';

const PROVIDERS = [
  { id: 'google', label: 'Google', icon: 'logo-google' as const },
  { id: 'apple', label: 'Apple', icon: 'logo-apple' as const },
  { id: 'instagram', label: 'Instagram', icon: 'logo-instagram' as const },
  { id: 'github', label: 'GitHub', icon: 'logo-github' as const },
];

interface AuthProviderButtonsProps {
  mode?: AuthMode;
}

export function AuthProviderButtons({
  mode = 'signin',
}: AuthProviderButtonsProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();

  const handlePress = (label: string) => {
    alert(
      `${label} Sign-In`,
      'Social OAuth providers will be connected soon. Use Email & Password above to continue.',
      undefined,
      'info'
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.captionRow}>
        <Text style={styles.caption}>
          {mode === 'signin' ? 'or Sign In with' : 'or Sign Up with'}
        </Text>
        <View style={styles.soonBadge}>
          <Text style={styles.soonText}>COMING SOON</Text>
        </View>
      </View>
      <View style={styles.row}>
        {PROVIDERS.map((p) => (
          <Pressable
            key={p.id}
            onPress={() => handlePress(p.label)}
            style={styles.circleBtn}
            accessibilityRole="button"
            accessibilityLabel={`${p.label} sign in (coming soon)`}
          >
            <Ionicons name={p.icon} size={20} color={palette.textSecondary} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  wrap: {
    alignItems: 'center' as const,
    marginTop: 24,
  },
  captionRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginBottom: 14,
  },
  caption: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 13,
  },
  soonBadge: {
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  soonText: {
    ...t.button,
    color: p.textMuted,
    fontSize: 9,
    letterSpacing: 0.8,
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
    opacity: 0.65,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
});

