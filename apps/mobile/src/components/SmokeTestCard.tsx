import { StyleSheet, Text, View } from 'react-native';

interface SmokeTestCardProps {
  sdkTarget: string;
  statusLabel: string;
}

export function SmokeTestCard({ sdkTarget, statusLabel }: SmokeTestCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.eyebrow}>DRIPOS • PHASE 0 SMOKE TEST</Text>
      <Text style={styles.title}>DripOS Ready</Text>
      <Text style={styles.subtitle}>Target: {sdkTarget}</Text>
      <View style={styles.badge}>
        <Text style={styles.badgeText}>{statusLabel}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 340,
    padding: 24,
    borderRadius: 16,
    backgroundColor: '#141417',
    borderWidth: 1,
    borderColor: '#27272D',
  },
  eyebrow: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    color: '#D1D5DB',
    fontSize: 14,
    marginBottom: 16,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#1E293B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  badgeText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
});

