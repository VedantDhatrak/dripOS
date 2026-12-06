import { useEffect, useState } from 'react';
import {
  GarmentCategorySchema,
  type ClothingItem,
  type GarmentCategory,
  type GarmentStatus,
} from '@dripos/shared';
import { Image } from 'expo-image';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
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
import { GlassView } from './GlassView';

interface TagEditorModalProps {
  item: ClothingItem | null;
  onClose: () => void;
}

export function TagEditorModal({ item, onClose }: TagEditorModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<GarmentCategory>('top');
  const [primaryColor, setPrimaryColor] = useState('');
  const [fabricGuess, setFabricGuess] = useState('');
  const [status, setStatus] = useState<GarmentStatus>('active');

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
    }
  }, [item]);

  if (!item) {
    return null;
  }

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
      onClose();
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to update garment'
      );
    }
  };

  const handleRetag = async () => {
    await retagGarment.mutateAsync(item.id);
    onClose();
  };

  const handleCutout = async () => {
    try {
      await generateCutout.mutateAsync(item.id);
      onClose();
    } catch (err) {
      Alert.alert(
        'Cutout Failed',
        err instanceof Error ? err.message : 'Unable to queue cutout'
      );
    }
  };

  const handleDelete = () => {
    Alert.alert('Remove Garment', `Delete "${item.name}" from your closet?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteGarment.mutateAsync(item.id);
          onClose();
        },
      },
    ]);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <GlassView variant="elevated" blur style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.topRow}>
              <Image
                source={getMediaSource(
                  item.media.cutoutUrl ?? item.media.originalUrl
                )}
                style={styles.preview}
                contentFit={item.media.cutoutUrl ? 'contain' : 'cover'}
              />
              <View style={styles.summaryBox}>
                <Text style={styles.aiSummary}>{item.tags.aiSummary}</Text>
                {item.ingestion.state === 'failed' && item.ingestion.error && (
                  <Text style={styles.errorText}>
                    Error: {item.ingestion.error}
                  </Text>
                )}
                <Text style={styles.metaLine}>
                  Formality {item.tags.formalityLevel}/5 • {item.tags.fit} •{' '}
                  {item.tags.pattern}
                </Text>
                {item.source.url ? (
                  <Pressable onPress={() => void Linking.openURL(item.source.url!)}>
                    <Text numberOfLines={1} style={styles.sourceLink}>
                      Link: {item.source.url}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() =>
                    setStatus(status === 'active' ? 'laundry' : 'active')
                  }
                  style={[
                    styles.statusToggle,
                    status === 'laundry' && styles.statusLaundry,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {status === 'laundry' ? 'In Laundry (Tap if Clean)' : 'Active (Tap for Laundry)'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <Text style={styles.label}>Name</Text>
            <TextInput value={name} onChangeText={setName} style={styles.input} />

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
                  style={[styles.catChip, category === cat && styles.catChipActive]}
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

            <View style={styles.rowFields}>
              <View style={styles.half}>
                <Text style={styles.label}>Primary Color</Text>
                <TextInput
                  value={primaryColor}
                  onChangeText={setPrimaryColor}
                  style={styles.input}
                />
              </View>
              <View style={styles.half}>
                <Text style={styles.label}>Fabric</Text>
                <TextInput
                  value={fabricGuess}
                  onChangeText={setFabricGuess}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.actions}>
              <Pressable onPress={() => void handleRetag()} style={styles.ghostBtn}>
                <Text style={styles.ghostText}>Re-Tag AI</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleCutout()}
                style={styles.ghostBtn}
              >
                <Text style={styles.ghostText}>
                  {item.media.cutoutUrl ? 'Redo Cutout' : 'Cutout'}
                </Text>
              </Pressable>
              <Pressable onPress={handleDelete} style={styles.deleteBtn}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>

            <View style={styles.footer}>
              <Pressable onPress={onClose} style={styles.cancelBtn}>
                <Text style={styles.cancelText}>Close</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleSave()}
                style={styles.saveBtn}
              >
                <Text style={styles.saveText}>
                  {updateGarment.isPending ? 'Saving...' : 'Save Changes'}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </GlassView>
      </View>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  backdrop: {
    flex: 1,
    backgroundColor: p.backdrop,
    justifyContent: 'flex-end' as const,
  },
  sheet: {
    maxHeight: '88%' as const,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderBottomWidth: 0,
  },
  topRow: {
    flexDirection: 'row' as const,
    gap: 14,
    marginBottom: 16,
  },
  preview: {
    width: 96,
    height: 112,
    borderRadius: 12,
    backgroundColor: p.primaryElevated,
  },
  summaryBox: {
    flex: 1,
    justifyContent: 'space-between' as const,
  },
  aiSummary: {
    ...t.body,
    color: p.textPrimary,
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    ...t.body,
    color: p.danger,
    fontSize: 12,
    marginTop: 4,
  },
  metaLine: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 12,
    textTransform: 'capitalize' as const,
    marginTop: 4,
  },
  sourceLink: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 11,
    marginTop: 4,
    textDecorationLine: 'underline' as const,
  },
  statusToggle: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignSelf: 'flex-start' as const,
  },
  statusLaundry: {
    backgroundColor: p.warningSoft,
    borderColor: p.warningBorder,
  },
  statusText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 11,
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
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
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
    paddingHorizontal: 10,
    paddingVertical: 6,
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
  rowFields: {
    flexDirection: 'row' as const,
    gap: 10,
  },
  half: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    marginTop: 4,
    marginBottom: 14,
  },
  ghostBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    backgroundColor: p.secondarySoft,
  },
  ghostText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 13,
  },
  deleteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  deleteText: {
    ...t.label,
    color: p.danger,
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cancelText: {
    ...t.label,
    color: p.textSecondary,
  },
  saveBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
  },
  saveText: {
    ...t.button,
    color: p.onSecondary,
  },
});

