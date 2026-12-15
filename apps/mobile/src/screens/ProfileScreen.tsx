import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AmbientBackdrop } from '../components/AmbientBackdrop';
import { ArchivedItemsModal } from '../components/ArchivedItemsModal';
import { GlassView } from '../components/GlassView';
import { getApiSettings } from '../config/apiConfig';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { usePreferences } from '../context/PreferencesContext';
import { useClosetStats } from '../hooks/useInsights';
import { useArchivedItems } from '../hooks/useWardrobe';
import {
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

interface ProfileScreenProps {
  visible: boolean;
  onClose: () => void;
  onOpenApiSettings: () => void;
}

function getInitials(name?: string, email?: string): string {
  const source = (name || email || 'DO').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function ProfileScreen({
  visible,
  onClose,
  onOpenApiSettings,
}: ProfileScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const { user, signOut } = useAuth();
  const { shuffleCloset, setShuffleCloset } = usePreferences();
  const { data: stats } = useClosetStats();
  const { data: archivedData } = useArchivedItems();
  const [archiveVisible, setArchiveVisible] = useState(false);

  const archivedCount = archivedData?.total ?? archivedData?.items.length ?? 0;

  const initials = getInitials(user?.name, user?.email);

  const handlePlaceholder = (title: string) => {
    alert(
      title,
      'This preference section is coming in an upcoming update.',
      undefined,
      'info'
    );
  };

  return (
    <Modal
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={onClose}
    >
      <AmbientBackdrop>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.topBar}>
            <Pressable onPress={onClose} style={styles.backBtn}>
              <Ionicons
                name="arrow-back"
                size={20}
                color={palette.textPrimary}
              />
            </Pressable>
            <Text style={styles.screenTitle}>Profile</Text>
            <View style={styles.topSpacer} />
          </View>

          <ScrollView
            {...SMOOTH_SCROLL_VIEW_PROPS}
            style={SMOOTH_WEB_SCROLL_STYLE}
            contentContainerStyle={styles.content}
          >
            <GlassView variant="elevated" blur style={styles.heroCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <Text style={styles.userName}>{user?.name ?? 'DripOS User'}</Text>
              <Text style={styles.userEmail}>
                {user?.email ?? 'personal@dripos.app'}
              </Text>
              <View style={styles.rolePill}>
                <Text style={styles.roleText}>PERSONAL WARDROBE OS</Text>
              </View>
            </GlassView>

            <View style={styles.statsRow}>
              <GlassView variant="card" style={styles.statBox}>
                <Text style={styles.statNum}>{stats?.totalActive ?? '—'}</Text>
                <Text style={styles.statLabel}>Pieces</Text>
              </GlassView>
              <GlassView variant="card" style={styles.statBox}>
                <Text style={styles.statNum}>
                  {stats?.totalSavedOutfits ?? '—'}
                </Text>
                <Text style={styles.statLabel}>Saved Fits</Text>
              </GlassView>
              <GlassView variant="card" style={styles.statBox}>
                <Text style={styles.statNum}>
                  {stats ? `${stats.utilizationPercent}%` : '—'}
                </Text>
                <Text style={styles.statLabel}>Utilized</Text>
              </GlassView>
            </View>

            <Text style={styles.sectionTitle}>Preferences & Account</Text>
            <GlassView variant="card" style={styles.menuCard}>
              <Pressable
                onPress={() => setShuffleCloset(!shuffleCloset)}
                style={styles.menuRow}
                accessibilityRole="switch"
                accessibilityLabel="Shuffle Closet"
                accessibilityState={{ checked: shuffleCloset }}
              >
                <View style={styles.menuIcon}>
                  <Ionicons
                    name="shuffle-outline"
                    size={18}
                    color={palette.secondaryLight}
                  />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>Shuffle Closet</Text>
                  <Text style={styles.menuSub}>
                    Randomize garment order on each visit
                  </Text>
                </View>
                <Switch
                  value={shuffleCloset}
                  onValueChange={setShuffleCloset}
                  trackColor={{
                    false: palette.glassBorderStrong,
                    true: palette.secondary,
                  }}
                  thumbColor={palette.textPrimary}
                />
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={() => setArchiveVisible(true)}
                style={styles.menuRow}
                accessibilityRole="button"
                accessibilityLabel="Archived Items"
              >
                <View style={styles.menuIcon}>
                  <Ionicons
                    name="archive-outline"
                    size={18}
                    color={palette.secondaryLight}
                  />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>Archived Items</Text>
                  <Text style={styles.menuSub}>
                    {archivedCount === 0
                      ? 'No archived pieces'
                      : `${archivedCount} ${archivedCount === 1 ? 'archived piece' : 'archived pieces'} • Tap to restore`}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={palette.textMuted}
                />
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={() => handlePlaceholder('Style Profile')}
                style={styles.menuRow}
              >
                <View style={styles.menuIcon}>
                  <Ionicons
                    name="shirt-outline"
                    size={18}
                    color={palette.secondaryLight}
                  />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>Style Profile</Text>
                  <Text style={styles.menuSub}>
                    Smart Casual, Streetwear & Minimalist
                  </Text>
                </View>
                <View style={styles.soonBadge}>
                  <Text style={styles.soonText}>SOON</Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={palette.textMuted}
                />
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={() => handlePlaceholder('Appearance')}
                style={styles.menuRow}
              >
                <View style={styles.menuIcon}>
                  <Ionicons
                    name="color-palette-outline"
                    size={18}
                    color={palette.secondaryLight}
                  />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>Theme & Typography</Text>
                  <Text style={styles.menuSub}>
                    Dark Glass • Space Grotesk
                  </Text>
                </View>
                <View style={styles.soonBadge}>
                  <Text style={styles.soonText}>SOON</Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={palette.textMuted}
                />
              </Pressable>

              <View style={styles.divider} />

              <Pressable
                onPress={() => {
                  onClose();
                  onOpenApiSettings();
                }}
                style={styles.menuRow}
              >
                <View style={styles.menuIcon}>
                  <Ionicons
                    name="server-outline"
                    size={18}
                    color={palette.secondaryLight}
                  />
                </View>
                <View style={styles.menuTextWrap}>
                  <Text style={styles.menuTitle}>API Connection</Text>
                  <Text numberOfLines={1} style={styles.menuSub}>
                    {getApiSettings().baseUrl}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={palette.textMuted}
                />
              </Pressable>
            </GlassView>

            <Pressable
              onPress={() => {
                onClose();
                signOut();
              }}
              style={styles.signOutBtn}
            >
              <Ionicons
                name="log-out-outline"
                size={18}
                color={palette.danger}
              />
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </AmbientBackdrop>

      <ArchivedItemsModal
        visible={archiveVisible}
        onClose={() => setArchiveVisible(false)}
      />
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topBar: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  screenTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
  },
  topSpacer: {
    width: 40,
  },
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  heroCard: {
    borderRadius: 20,
    padding: 22,
    alignItems: 'center' as const,
    marginBottom: 14,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: p.secondary,
    borderWidth: 2,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 12,
  },
  avatarText: {
    ...t.display,
    color: p.onSecondary,
    fontSize: 24,
  },
  userName: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 20,
  },
  userEmail: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  rolePill: {
    marginTop: 12,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 10,
    letterSpacing: 1,
  },
  statsRow: {
    flexDirection: 'row' as const,
    gap: 8,
    marginBottom: 22,
  },
  statBox: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center' as const,
  },
  statNum: {
    ...t.heading,
    color: p.secondaryLight,
    fontSize: 18,
  },
  statLabel: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  sectionTitle: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 16,
    marginBottom: 10,
  },
  menuCard: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 4,
    marginBottom: 20,
  },
  menuRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    paddingVertical: 13,
    gap: 12,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  menuTextWrap: {
    flex: 1,
  },
  menuTitle: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
  },
  menuSub: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
    marginTop: 1,
  },
  soonBadge: {
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  soonText: {
    ...t.button,
    color: p.textMuted,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  divider: {
    height: 1,
    backgroundColor: p.glassBorder,
  },
  signOutBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  signOutText: {
    ...t.button,
    color: p.danger,
    fontSize: 14,
  },
});

