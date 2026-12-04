import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIngestUrl } from '../hooks/useInsights';
import { useAddGarment } from '../hooks/useWardrobe';
import {
  WebViewProductExtractorModal,
  type ExtractedWebViewProduct,
} from './WebViewProductExtractorModal';

interface AddItemSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AddItemSheet({ visible, onClose }: AddItemSheetProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [savedLinkUrl, setSavedLinkUrl] = useState<string | undefined>(undefined);
  const [linkFallbackNote, setLinkFallbackNote] = useState<string | undefined>(
    undefined
  );
  const [webViewUrl, setWebViewUrl] = useState<string | null>(null);

  const addGarment = useAddGarment();
  const ingestUrl = useIngestUrl();

  const resetAndClose = () => {
    setName('');
    setBrand('');
    setProductUrl('');
    setSavedLinkUrl(undefined);
    setLinkFallbackNote(undefined);
    setWebViewUrl(null);
    onClose();
  };

  const extractFirstUrl = (raw: string): string => {
    const match = raw.match(/https?:\/\/[^\s"'<>)\]]+/i);
    return match ? match[0].replace(/[.,!?;:]+$/, '') : raw.trim();
  };

  const handleImportUrl = async () => {
    const extracted = extractFirstUrl(productUrl);
    if (!extracted) return;

    setSavedLinkUrl(undefined);
    setLinkFallbackNote(undefined);

    try {
      const res = await ingestUrl.mutateAsync(extracted);
      if (res.status === 'imported') {
        resetAndClose();
        return;
      }

      if (res.title && !name.trim()) setName(res.title);
      if (res.brand && !brand.trim()) setBrand(res.brand);
      setSavedLinkUrl(res.url);
      setLinkFallbackNote(
        res.reason ??
          'Server fetch failed — opening in-app browser fallback, or attach a screenshot below.'
      );
      setWebViewUrl(res.url);
    } catch (err) {
      Alert.alert(
        'Link Import Failed',
        err instanceof Error ? err.message : 'Unable to process link'
      );
    }
  };

  const handleWebViewExtracted = async (extracted: ExtractedWebViewProduct) => {
    setWebViewUrl(null);
    try {
      await addGarment.mutateAsync({
        imageUri: extracted.imageUri,
        sourceType: 'url',
        sourceUrl: extracted.finalUrl,
        name: name.trim() || extracted.title,
        brand: brand.trim() || extracted.brand,
      });
      resetAndClose();
    } catch (err) {
      Alert.alert(
        'Upload Failed',
        err instanceof Error ? err.message : 'Unable to save extracted product'
      );
    }
  };

  const handlePick = async (source: 'camera' | 'gallery') => {
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission Needed',
          `Please allow ${source} access to add clothes to your wardrobe.`
        );
        return;
      }

      const pickerResult =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              quality: 0.9,
              allowsEditing: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.9,
              allowsEditing: true,
            });

      if (pickerResult.canceled || !pickerResult.assets[0]) {
        return;
      }

      const asset = pickerResult.assets[0];
      await addGarment.mutateAsync({
        imageUri: asset.uri,
        imageWidth: asset.width,
        sourceType: savedLinkUrl ? 'url' : source,
        sourceUrl: savedLinkUrl,
        name,
        brand,
      });

      resetAndClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to upload garment';
      Alert.alert('Upload Failed', message);
    }
  };

  const busy = addGarment.isPending || ingestUrl.isPending;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.title}>Add to DripOS Closet</Text>
            <Text style={styles.subtitle}>
              Snap a photo, upload from gallery, or import an online product link.
            </Text>

            <View style={styles.urlRow}>
              <TextInput
                value={productUrl}
                onChangeText={(val) => {
                  setProductUrl(val);
                  if (linkFallbackNote) setLinkFallbackNote(undefined);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="Paste shopping URL (optional)"
                placeholderTextColor="#52525B"
                style={[styles.input, styles.urlInput]}
              />
              <Pressable
                disabled={busy || productUrl.trim().length === 0}
                onPress={() => void handleImportUrl()}
                style={styles.urlBtn}
              >
                <Text style={styles.urlBtnText}>Import</Text>
              </Pressable>
            </View>

            {linkFallbackNote ? (
              <View style={styles.noteBanner}>
                <Text style={styles.noteText}>{linkFallbackNote}</Text>
              </View>
            ) : null}

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Optional custom name (AI fills if blank)"
              placeholderTextColor="#52525B"
              style={styles.input}
            />
            <TextInput
              value={brand}
              onChangeText={setBrand}
              placeholder="Optional brand (e.g. Zara, Uniqlo)"
              placeholderTextColor="#52525B"
              style={styles.input}
            />

            {busy ? (
              <View style={styles.uploading}>
                <ActivityIndicator color="#38BDF8" />
                <Text style={styles.uploadingText}>
                  {ingestUrl.isPending
                    ? 'Fetching product link...'
                    : 'Compressing & uploading...'}
                </Text>
              </View>
            ) : (
              <View style={styles.buttons}>
                <Pressable
                  onPress={() => void handlePick('gallery')}
                  style={[
                    styles.btn,
                    savedLinkUrl ? styles.primaryBtn : styles.secondaryBtn,
                  ]}
                >
                  <Text
                    style={
                      savedLinkUrl
                        ? styles.primaryBtnText
                        : styles.secondaryBtnText
                    }
                  >
                    {savedLinkUrl
                      ? 'Attach Product Screenshot (Gallery)'
                      : 'Choose from Gallery'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handlePick('camera')}
                  style={[
                    styles.btn,
                    savedLinkUrl ? styles.secondaryBtn : styles.primaryBtn,
                  ]}
                >
                  <Text
                    style={
                      savedLinkUrl
                        ? styles.secondaryBtnText
                        : styles.primaryBtnText
                    }
                  >
                    Take Photo
                  </Text>
                </Pressable>
              </View>
            )}

            <Pressable onPress={resetAndClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>Cancel</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>

      <WebViewProductExtractorModal
        visible={Boolean(webViewUrl)}
        url={webViewUrl}
        onExtracted={(data) => void handleWebViewExtracted(data)}
        onClose={() => setWebViewUrl(null)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '88%',
    backgroundColor: '#141418',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 22,
    borderTopWidth: 1,
    borderColor: '#27272F',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    marginBottom: 16,
  },
  urlRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  urlInput: {
    flex: 1,
    marginBottom: 0,
  },
  urlBtn: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#38BDF8',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  urlBtnText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 13,
  },
  noteBanner: {
    backgroundColor: '#1E293B',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  noteText: {
    color: '#93C5FD',
    fontSize: 12,
    lineHeight: 17,
  },
  input: {
    backgroundColor: '#0B0B0E',
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#27272F',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    fontSize: 14,
  },
  uploading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 18,
  },
  uploadingText: {
    color: '#38BDF8',
    fontWeight: '600',
  },
  buttons: {
    gap: 10,
    marginTop: 4,
  },
  btn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtn: {
    backgroundColor: '#38BDF8',
  },
  primaryBtnText: {
    color: '#09090B',
    fontWeight: '700',
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: '#1E1E26',
    borderWidth: 1,
    borderColor: '#32323E',
  },
  secondaryBtnText: {
    color: '#F4F4F5',
    fontWeight: '600',
    fontSize: 15,
  },
  closeBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 4,
  },
  closeText: {
    color: '#9CA3AF',
    fontWeight: '600',
  },
});
