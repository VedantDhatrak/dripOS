import { Text, View } from 'react-native';
import type { GlobalPalette } from '../theme/palette';
import { useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

interface SmokeTestCardProps {
  sdkTarget: string;
  statusLabel: string;
}

export function SmokeTestCard({ sdkTarget, statusLabel }: SmokeTestCardProps) {
  const styles = useThemedStyles(createStyles);

  return (
    <GlassView variant="card" style={styles.card}>
      <Text style={styles.eyebrow}>DRIPOS • PHASE 0 SMOKE TEST</Text>
      <Text style={styles.title}>DripOS Ready</Text>
      <Text style={styles.subtitle}>Target: {sdkTarget}</Text>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{statusLabel}</Text>
      </View>
    </GlassView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  card: {
    width: '100%' as const,
    maxWidth: 340,
    padding: 24,
    borderRadius: 16,
  },
  eyebrow: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 11,
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  title: {
    ...t.display,
    color: p.textPrimary,
    fontSize: 26,
    marginBottom: 6,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 14,
    marginBottom: 16,
  },
  badge: {
    alignSelf: 'flex-start' as const,
    backgroundColor: p.secondarySoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
  },
  badgeText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 12,
  },
});
