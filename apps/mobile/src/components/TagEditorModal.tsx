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
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  useDeleteGarment,
  useRetagGarment,
  useUpdateGarment,
} from '../hooks/useWardrobe';
import { getMediaSource } from '../lib/apiClient';

interface TagEditorModalProps {
  item: ClothingItem | null;
  onClose: () => void;
}

export function TagEditorModal({ item, onClose }: TagEditorModalProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<GarmentCategory>('top');
  const [primaryColor, setPrimaryColor] = useState('');
  const [fabricGuess, setFabricGuess] = useState('');
  const [status, setStatus] = useState<GarmentStatus>('active');

  const updateGarment = useUpdateGarment();
  const retagGarment = useRetagGarment();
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
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.topRow}>
              <Image
                source={getMediaSource(item.media.originalUrl)}
                style={styles.preview}
                contentFit="cover"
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
              placeholderTextColor="#52525B"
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
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#141418',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    borderTopWidth: 1,
    borderColor: '#27272F',
  },
  topRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 16,
  },
  preview: {
    width: 96,
    height: 112,
    borderRadius: 12,
    backgroundColor: '#1E1E24',
  },
  summaryBox: {
    flex: 1,
    justifyContent: 'space-between',
  },
  aiSummary: {
    color: '#E4E4E7',
    fontSize: 13,
    lineHeight: 18,
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
    marginTop: 4,
  },
  metaLine: {
    color: '#9CA3AF',
    fontSize: 12,
    textTransform: 'capitalize',
    marginTop: 4,
  },
  sourceLink: {
    color: '#38BDF8',
    fontSize: 11,
    marginTop: 4,
    textDecorationLine: 'underline',
  },
  statusToggle: {
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#1E293B',
    alignSelf: 'flex-start',
  },
  statusLaundry: {
    backgroundColor: '#78350F',
  },
  statusText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '600',
  },
  label: {
    color: '#A1A1AA',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#0B0B0E',
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#27272F',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#1C1C22',
    borderWidth: 1,
    borderColor: '#2E2E38',
  },
  catChipActive: {
    backgroundColor: '#38BDF8',
    borderColor: '#38BDF8',
  },
  catText: {
    color: '#D4D4D8',
    fontSize: 12,
    textTransform: 'capitalize',
  },
  catTextActive: {
    color: '#09090B',
    fontWeight: '700',
  },
  rowFields: {
    flexDirection: 'row',
    gap: 10,
  },
  half: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 14,
  },
  ghostBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  ghostText: {
    color: '#38BDF8',
    fontWeight: '600',
    fontSize: 13,
  },
  deleteBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#EF4444',
  },
  deleteText: {
    color: '#EF4444',
    fontWeight: '600',
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  cancelText: {
    color: '#A1A1AA',
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 10,
  },
  saveText: {
    color: '#09090B',
    fontWeight: '700',
  },
});

