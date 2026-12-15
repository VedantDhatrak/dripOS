import { Ionicons } from '@expo/vector-icons';
import {
  GarmentCategorySchema,
  type ClothingItem,
  type GarmentCategory,
  type GarmentStatus,
} from '@dripos/shared';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import { useDialog } from '../context/DialogContext';
import {
  useDeleteGarment,
  useGenerateCutout,
  useRetagGarment,
  useUpdateGarment,
} from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import type { CardRect } from './GarmentCard';
import { GlassView } from './GlassView';

interface TagEditorModalProps {
  item: ClothingItem | null;
  originRect?: CardRect | null;
  onClose: () => void;
}

function getDomainLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function TagEditorModal({
  item,
  originRect,
  onClose,
}: TagEditorModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();

  const initialScreen = Dimensions.get('screen');
  const [rootSize, setRootSize] = useState({
    width: initialScreen.width,
    height: initialScreen.height,
  });

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<GarmentCategory>('top');
  const [primaryColor, setPrimaryColor] = useState('');
  const [fabricGuess, setFabricGuess] = useState('');
  const [status, setStatus] = useState<GarmentStatus>('active');
  const [isEditing, setIsEditing] = useState(false);
  const [closing, setClosing] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;

  const updateGarment = useUpdateGarment();
  const retagGarment = useRetagGarment();
  const generateCutout = useGenerateCutout();
  const deleteGarment = useDeleteGarment();

  useEffect(() => {
    if (item) {
      setName(item.name);
      setBrand(item.brand ?? '');
      setCategory(item.category);
      setPrimaryColor(item.tags.primaryColor);
      setFabricGuess(item.tags.fabricGuess);
      setStatus(item.status);
      setIsEditing(false);
      setClosing(false);

      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 420,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }).start();
    }
  }, [item, progress]);

  if (!item) {
    return null;
  }

  const handleRootLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setRootSize({ width, height });
    }
  };

  const startRect: CardRect = originRect ?? {
    x: 24,
    y: rootSize.height * 0.25,
    width: rootSize.width * 0.44,
    height: 220,
  };

  const dx = startRect.x + startRect.width / 2 - rootSize.width / 2;
  const dy = startRect.y + startRect.height / 2 - rootSize.height / 2;
  const sx = Math.max(0.15, startRect.width / rootSize.width);
  const sy = Math.max(0.15, startRect.height / rootSize.height);

  const handleAnimatedClose = () => {
    if (closing) return;
    setClosing(true);
    Animated.timing(progress, {
      toValue: 0,
      duration: 360,
      easing: Easing.bezier(0.32, 0, 0.67, 0),
      useNativeDriver: true,
    }).start(() => {
      onClose();
    });
  };

  const handleToggleLaundry = async () => {
    const nextStatus: GarmentStatus = status === 'active' ? 'laundry' : 'active';
    setStatus(nextStatus);
    try {
      await updateGarment.mutateAsync({
        id: item.id,
        patch: { status: nextStatus },
      });
    } catch {
      setStatus(status);
    }
  };

  const handleSave = async () => {
    try {
      await updateGarment.mutateAsync({
        id: item.id,
        patch: {
          name: name.trim() || item.name,
          brand: brand.trim() || undefined,
          category,
          status,
          tags: {
            primaryColor: primaryColor.trim() || item.tags.primaryColor,
            fabricGuess: fabricGuess.trim() || item.tags.fabricGuess,
          },
          userVerified: true,
        },
      });
      setIsEditing(false);
    } catch (err) {
      alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to update garment',
        undefined,
        'error'
      );
    }
  };

  const handleRetag = async () => {
    await retagGarment.mutateAsync(item.id);
    handleAnimatedClose();
  };

  const handleCutout = async () => {
    try {
      await generateCutout.mutateAsync(item.id);
      handleAnimatedClose();
    } catch (err) {
      alert(
        'Cutout Failed',
        err instanceof Error ? err.message : 'Unable to queue cutout',
        undefined,
        'error'
      );
    }
  };

  const handleArchive = () => {
    alert(
      'Archive Garment',
      `Move "${item.name}" to your archive? You can restore it anytime from Profile.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Archive',
          onPress: async () => {
            try {
              await updateGarment.mutateAsync({
                id: item.id,
                patch: { status: 'archived' },
              });
              handleAnimatedClose();
            } catch (err) {
              alert(
                'Archive Failed',
                err instanceof Error ? err.message : 'Unable to archive garment',
                undefined,
                'error'
              );
            }
          },
        },
      ],
      'warning'
    );
  };

  const handleRestore = async () => {
    try {
      await updateGarment.mutateAsync({
        id: item.id,
        patch: { status: 'active' },
      });
      setStatus('active');
      handleAnimatedClose();
    } catch (err) {
      alert(
        'Restore Failed',
        err instanceof Error ? err.message : 'Unable to restore garment',
        undefined,
        'error'
      );
    }
  };

  const handleDelete = () => {
    alert(
      'Remove Garment',
      `Delete "${item.name}" from your closet?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteGarment.mutateAsync(item.id);
            handleAnimatedClose();
          },
        },
      ],
      'warning'
    );
  };

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [dx, 0],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [dy, 0],
  });
  const scaleX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [sx, 1],
  });
  const scaleY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [sy, 1],
  });
  const containerOpacity = progress.interpolate({
    inputRange: [0, 0.08, 1],
    outputRange: [0.35, 1, 1],
  });
  const backdropOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });
  const detailOpacity = progress.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [0, 0, 1],
  });

  const hasCutout = Boolean(item.media.cutoutUrl);
  const imagePath =
    item.media.cutoutUrl ?? item.media.thumbnailUrl ?? item.media.originalUrl;

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={handleAnimatedClose}
    >
      <View onLayout={handleRootLayout} style={styles.root}>
        <Animated.View
          style={[styles.backdrop, { opacity: backdropOpacity }]}
        />

        <Animated.View
          style={[
            styles.expandingContainer,
            {
              opacity: containerOpacity,
              transform: [
                { translateX },
                { translateY },
                { scaleX },
                { scaleY },
              ],
            },
          ]}
        >
          <KeyboardAvoidingView
            style={styles.flexOne}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              {...SMOOTH_SCROLL_VIEW_PROPS}
              style={SMOOTH_WEB_SCROLL_STYLE}
              contentContainerStyle={styles.scrollContent}
            >
              <View
                style={[styles.heroWrap, hasCutout && styles.heroWrapCutout]}
              >
                <Image
                  source={getMediaSource(imagePath)}
                  style={styles.heroImage}
                  contentFit={hasCutout ? 'contain' : 'cover'}
                />
                <LinearGradient
                  pointerEvents="none"
                  colors={['transparent', palette.primary]}
                  start={{ x: 0.5, y: 0.45 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.heroFade}
                />
                <Animated.View
                  style={[styles.heroTopBar, { opacity: detailOpacity }]}
                >
                  <SafeAreaView edges={['top']} style={styles.safeTopBar}>
                    <Pressable
                      onPress={handleAnimatedClose}
                      style={styles.circleBarBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Back to Closet"
                    >
                      <Ionicons
                        name="arrow-back"
                        size={20}
                        color={palette.textPrimary}
                      />
                    </Pressable>
                    <View style={styles.topRightActions}>
                      <Pressable
                        onPress={() => setIsEditing((prev) => !prev)}
                        style={[
                          styles.circleBarBtn,
                          isEditing && styles.circleBarBtnActive,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Edit details"
                      >
                        <Ionicons
                          name={isEditing ? 'close' : 'create-outline'}
                          size={18}
                          color={
                            isEditing
                              ? palette.secondaryLight
                              : palette.textPrimary
                          }
                        />
                      </Pressable>
                      <Pressable
                        disabled={deleteGarment.isPending}
                        onPress={handleDelete}
                        style={styles.circleDeleteBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Delete garment"
                      >
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color={palette.danger}
                        />
                      </Pressable>
                    </View>
                  </SafeAreaView>
                </Animated.View>
              </View>

              <Animated.View
                style={[styles.bodyContent, { opacity: detailOpacity }]}
              >
                <View style={styles.titleSection}>
                  <View style={styles.badgesRow}>
                    <View style={styles.categoryPill}>
                      <Text style={styles.categoryPillText}>
                        {category.replace('_', ' ')}
                      </Text>
                    </View>
                    {brand.trim().length > 0 && (
                      <View style={styles.brandPill}>
                        <Text style={styles.brandPillText}>{brand}</Text>
                      </View>
                    )}
                    <Pressable
                      onPress={() =>
                        status === 'archived'
                          ? void handleRestore()
                          : void handleToggleLaundry()
                      }
                      style={[
                        styles.statusToggle,
                        status === 'laundry' && styles.statusLaundry,
                      ]}
                    >
                      <Ionicons
                        name={
                          status === 'archived'
                            ? 'archive-outline'
                            : status === 'laundry'
                              ? 'water-outline'
                              : 'checkmark-circle-outline'
                        }
                        size={13}
                        color={
                          status === 'archived'
                            ? palette.textSecondary
                            : status === 'laundry'
                              ? palette.warning
                              : palette.success
                        }
                      />
                      <Text
                        style={[
                          styles.statusText,
                          status === 'laundry' && styles.statusTextLaundry,
                        ]}
                      >
                        {status === 'archived'
                          ? 'Archived'
                          : status === 'laundry'
                            ? 'In Laundry'
                            : 'Active'}
                      </Text>
                    </Pressable>
                  </View>

                  <Text style={styles.garmentTitle}>{name}</Text>
                  <Text style={styles.aiSummary}>{item.tags.aiSummary}</Text>

                  {item.ingestion.state === 'failed' &&
                    item.ingestion.error && (
                      <Text style={styles.errorText}>
                        Error: {item.ingestion.error}
                      </Text>
                    )}
                </View>

                {!isEditing ? (
                  <>
                    <View style={styles.metaGrid}>
                      <GlassView variant="card" style={styles.metaCard}>
                        <Text style={styles.metaLabel}>COLOR</Text>
                        <Text style={styles.metaValue}>{primaryColor}</Text>
                      </GlassView>
                      <GlassView variant="card" style={styles.metaCard}>
                        <Text style={styles.metaLabel}>FORMALITY</Text>
                        <Text style={styles.metaValue}>
                          {item.tags.formalityLevel}/5 • {item.tags.fit}
                        </Text>
                      </GlassView>
                    </View>

                    <GlassView variant="card" style={styles.metaWideCard}>
                      <View style={styles.metaWideCol}>
                        <Text style={styles.metaLabel}>FABRIC & TEXTURE</Text>
                        <Text style={styles.metaValue}>
                          {fabricGuess} • {item.tags.pattern}
                        </Text>
                      </View>
                      {item.source.url ? (
                        <Pressable
                          onPress={() => void Linking.openURL(item.source.url!)}
                          style={styles.linkChip}
                        >
                          <Ionicons
                            name="open-outline"
                            size={13}
                            color={palette.secondaryLight}
                          />
                          <Text style={styles.linkChipText}>
                            {getDomainLabel(item.source.url)}
                          </Text>
                        </Pressable>
                      ) : null}
                    </GlassView>

                    <View style={styles.actions}>
                      <Pressable
                        disabled={retagGarment.isPending}
                        onPress={() => void handleRetag()}
                        style={styles.ghostBtn}
                      >
                        <Ionicons
                          name="sparkles-outline"
                          size={15}
                          color={palette.secondaryLight}
                        />
                        <Text style={styles.ghostText}>
                          {retagGarment.isPending ? 'Tagging...' : 'Re-Tag AI'}
                        </Text>
                      </Pressable>
                      <Pressable
                        disabled={generateCutout.isPending}
                        onPress={() => void handleCutout()}
                        style={styles.ghostBtn}
                      >
                        <Ionicons
                          name="cut-outline"
                          size={15}
                          color={palette.secondaryLight}
                        />
                        <Text style={styles.ghostText}>
                          {generateCutout.isPending
                            ? 'Queuing...'
                            : item.media.cutoutUrl
                              ? 'Redo Cutout'
                              : 'Cutout'}
                        </Text>
                      </Pressable>
                    </View>

                    <Pressable
                      onPress={() => setIsEditing(true)}
                      style={styles.editPromptBtn}
                    >
                      <Ionicons
                        name="create-outline"
                        size={16}
                        color={palette.textPrimary}
                      />
                      <Text style={styles.editPromptText}>
                        Edit Garment Details
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={updateGarment.isPending}
                      onPress={
                        status === 'archived'
                          ? () => void handleRestore()
                          : handleArchive
                      }
                      style={styles.archiveBtn}
                      accessibilityRole="button"
                      accessibilityLabel={
                        status === 'archived'
                          ? 'Restore to Closet'
                          : 'Archive Garment'
                      }
                    >
                      <Ionicons
                        name={
                          status === 'archived'
                            ? 'arrow-undo-outline'
                            : 'archive-outline'
                        }
                        size={16}
                        color={palette.textSecondary}
                      />
                      <Text style={styles.archiveBtnText}>
                        {status === 'archived'
                          ? 'Restore to Closet'
                          : 'Archive Garment'}
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <GlassView variant="card" style={styles.editCard}>
                    <Text style={styles.label}>Name</Text>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      style={styles.input}
                    />

                    <Text style={styles.label}>Brand</Text>
                    <TextInput
                      value={brand}
                      onChangeText={setBrand}
                      placeholder="Optional"
                      placeholderTextColor={palette.textMuted}
                      style={styles.input}
                    />

                    <Text style={styles.label}>Category</Text>
                    <View style={styles.chipWrap}>
                      {GarmentCategorySchema.options.map((cat) => (
                        <Pressable
                          key={cat}
                          onPress={() => setCategory(cat)}
                          style={[
                            styles.catChip,
                            category === cat && styles.catChipActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.catText,
                              category === cat && styles.catTextActive,
                            ]}
                          >
                            {cat.replace('_', ' ')}
                          </Text>
                        </Pressable>
                      ))}
                    </View>

                    <Text style={styles.label}>Primary Color</Text>
                    <TextInput
                      value={primaryColor}
                      onChangeText={setPrimaryColor}
                      style={styles.input}
                    />

                    <Text style={styles.label}>Fabric</Text>
                    <TextInput
                      value={fabricGuess}
                      onChangeText={setFabricGuess}
                      style={styles.input}
                    />

                    <View style={styles.editFooter}>
                      <Pressable
                        onPress={() => setIsEditing(false)}
                        style={styles.cancelEditBtn}
                      >
                        <Text style={styles.cancelEditText}>Cancel</Text>
                      </Pressable>
                      <Pressable
                        disabled={updateGarment.isPending}
                        onPress={() => void handleSave()}
                        style={styles.saveBtn}
                      >
                        <Text style={styles.saveText}>
                          {updateGarment.isPending ? 'Saving...' : 'Save Changes'}
                        </Text>
                      </Pressable>
                    </View>
                  </GlassView>
                )}
              </Animated.View>
            </ScrollView>
          </KeyboardAvoidingView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  root: {
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: p.backdrop,
  },
  expandingContainer: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: p.primary,
    overflow: 'hidden' as const,
  },
  scrollContent: {
    paddingBottom: 56,
  },
  heroWrap: {
    width: '100%' as const,
    height: 310,
    backgroundColor: p.primaryElevated,
    position: 'relative' as const,
  },
  heroWrapCutout: {
    backgroundColor: p.glassSurface,
    paddingTop: 54,
    paddingBottom: 16,
  },
  heroImage: {
    width: '100%' as const,
    height: '100%' as const,
  },
  heroFade: {
    position: 'absolute' as const,
    left: 0,
    right: 0,
    bottom: 0,
    height: 90,
  },
  heroTopBar: {
    position: 'absolute' as const,
    top: 0,
    left: 0,
    right: 0,
  },
  safeTopBar: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    alignItems: 'center' as const,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  topRightActions: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 8,
  },
  circleBarBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: p.glassBar,
    borderWidth: 1,
    borderColor: p.glassBorderStrong,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  circleBarBtnActive: {
    backgroundColor: p.secondarySoft,
    borderColor: p.secondaryBorder,
  },
  circleDeleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: p.dangerSoft,
    borderWidth: 1,
    borderColor: p.dangerBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  bodyContent: {
    paddingHorizontal: 18,
    marginTop: -12,
  },
  titleSection: {
    marginBottom: 16,
  },
  badgesRow: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    alignItems: 'center' as const,
    gap: 8,
    marginBottom: 10,
  },
  categoryPill: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  categoryPillText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 11,
    textTransform: 'uppercase' as const,
  },
  brandPill: {
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  brandPillText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 11,
  },
  statusToggle: {
    marginLeft: 'auto' as const,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: p.successSoft,
    borderWidth: 1,
    borderColor: p.successBorder,
  },
  statusLaundry: {
    backgroundColor: p.warningSoft,
    borderColor: p.warningBorder,
  },
  statusText: {
    ...t.button,
    color: p.success,
    fontSize: 11,
  },
  statusTextLaundry: {
    color: p.warning,
  },
  garmentTitle: {
    ...t.display,
    color: p.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    marginBottom: 6,
  },
  aiSummary: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    ...t.body,
    color: p.danger,
    fontSize: 12,
    marginTop: 6,
  },
  metaGrid: {
    flexDirection: 'row' as const,
    gap: 10,
    marginBottom: 10,
  },
  metaCard: {
    flex: 1,
    borderRadius: 14,
    padding: 13,
  },
  metaWideCard: {
    borderRadius: 14,
    padding: 13,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    gap: 10,
    marginBottom: 14,
  },
  metaWideCol: {
    flex: 1,
  },
  metaLabel: {
    ...t.button,
    color: p.textMuted,
    fontSize: 10,
    letterSpacing: 0.9,
    marginBottom: 4,
  },
  metaValue: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 14,
    textTransform: 'capitalize' as const,
  },
  linkChip: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 5,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  linkChipText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 11,
  },
  actions: {
    flexDirection: 'row' as const,
    gap: 10,
    marginBottom: 12,
  },
  ghostBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    backgroundColor: p.secondarySoft,
  },
  ghostText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 13,
  },
  editPromptBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorderStrong,
  },
  archiveBtn: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
    marginTop: 10,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  archiveBtnText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
  editPromptText: {
    ...t.button,
    color: p.textPrimary,
    fontSize: 14,
  },
  editCard: {
    borderRadius: 16,
    padding: 16,
  },
  label: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 12,
    marginBottom: 6,
  },
  input: {
    ...t.body,
    backgroundColor: p.primary,
    color: p.textPrimary,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 12,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: 8,
    marginBottom: 14,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
  },
  catChipActive: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  catText: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 12,
    textTransform: 'capitalize' as const,
  },
  catTextActive: {
    ...t.button,
    color: p.onSecondary,
  },
  editFooter: {
    flexDirection: 'row' as const,
    gap: 10,
    marginTop: 4,
  },
  cancelEditBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
  },
  cancelEditText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 14,
  },
  saveBtn: {
    flex: 1.5,
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingVertical: 13,
    borderRadius: 999,
    alignItems: 'center' as const,
  },
  saveText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 14,
  },
});
