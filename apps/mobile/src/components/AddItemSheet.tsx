import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useIngestUrl } from '../hooks/useInsights';
import { useAddGarment } from '../hooks/useWardrobe';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';
import {
  WebViewProductExtractorModal,
  type ExtractedWebViewProduct,
} from './WebViewProductExtractorModal';

interface AddItemSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AddItemSheet({ visible, onClose }: AddItemSheetProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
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
        <GlassView variant="elevated" blur style={styles.sheet}>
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
                placeholderTextColor={palette.textMuted}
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
              placeholderTextColor={palette.textMuted}
              style={styles.input}
            />
            <TextInput
              value={brand}
              onChangeText={setBrand}
              placeholder="Optional brand (e.g. Zara, Uniqlo)"
              placeholderTextColor={palette.textMuted}
              style={styles.input}
            />

            {busy ? (
              <View style={styles.uploading}>
                <ActivityIndicator color={palette.secondaryLight} />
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
        </GlassView>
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
    padding: 22,
    borderBottomWidth: 0,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 20,
    marginBottom: 4,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  urlRow: {
    flexDirection: 'row' as const,
    gap: 8,
    marginBottom: 10,
  },
  urlInput: {
    flex: 1,
    marginBottom: 0,
  },
  urlBtn: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center' as const,
  },
  urlBtnText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 13,
  },
  noteBanner: {
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  noteText: {
    ...t.body,
    color: p.secondaryLight,
    fontSize: 12,
    lineHeight: 17,
  },
  input: {
    ...t.body,
    backgroundColor: p.primary,
    color: p.textPrimary,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    fontSize: 14,
  },
  uploading: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 10,
    paddingVertical: 18,
  },
  uploadingText: {
    ...t.label,
    color: p.secondaryLight,
  },
  buttons: {
    gap: 10,
    marginTop: 4,
  },
  btn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center' as const,
  },
  primaryBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
  },
  primaryBtnText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
  secondaryBtn: {
    backgroundColor: p.glassElevated,
    borderWidth: 1,
    borderColor: p.glassBorderStrong,
  },
  secondaryBtnText: {
    ...t.label,
    color: p.textPrimary,
    fontSize: 15,
  },
  closeBtn: {
    alignItems: 'center' as const,
    paddingVertical: 14,
    marginTop: 4,
  },
  closeText: {
    ...t.label,
    color: p.textSecondary,
  },
});
