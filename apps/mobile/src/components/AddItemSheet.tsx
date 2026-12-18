import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useDialog } from '../context/DialogContext';
import { useIngestUrl } from '../hooks/useInsights';
import { useAddGarment } from '../hooks/useWardrobe';
import {
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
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

const TRACKING_PARAM_PREFIXES = ['utm_', 'pd_rd_', 'pf_rd_', 'hsa_'] as const;

const TRACKING_PARAM_NAMES = new Set([
  'fbclid',
  'gclid',
  'gbraid',
  'wbraid',
  'dclid',
  'msclkid',
  'yclid',
  'twclid',
  'ttclid',
  'li_fat_id',
  'mc_cid',
  'mc_eid',
  'igshid',
  'igsh',
  'si',
  'ref',
  'ref_',
  'cmpid',
  'aff_id',
  'affid',
  'affiliate_id',
  'irclickid',
  'clickid',
  's_kwcid',
  'ef_id',
  '_hsenc',
  '_hsmi',
  'mkt_tok',
  'spm',
  'scm',
  'pvid',
  'dib',
  'dib_tag',
  'qid',
  'crid',
  'sprefix',
  'share',
  'share_id',
  'shared_from',
  'social_share',
]);

function isTrackingParam(key: string): boolean {
  const lower = key.toLowerCase();
  if (TRACKING_PARAM_NAMES.has(lower)) return true;
  return TRACKING_PARAM_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function optimizeProductUrl(raw: string): string {
  const match = raw.match(/(?:https?:\/\/|www\.)[^\s"'<>)\]]+/i);
  if (!match) return raw.trim();

  let candidate = match[0].replace(/[.,!?;:'")\]}>]+$/, '');
  if (/^www\./i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.search.length > 1) {
      const kept = parsed.search
        .slice(1)
        .split('&')
        .filter((pair) => {
          if (!pair) return false;
          const eqIdx = pair.indexOf('=');
          const rawKey = eqIdx === -1 ? pair : pair.slice(0, eqIdx);
          try {
            return !isTrackingParam(decodeURIComponent(rawKey));
          } catch {
            return !isTrackingParam(rawKey);
          }
        });
      parsed.search = kept.length > 0 ? `?${kept.join('&')}` : '';
    }
    return parsed.toString();
  } catch {
    return candidate;
  }
}

export function AddItemSheet({ visible, onClose }: AddItemSheetProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [productUrl, setProductUrl] = useState('');
  const [savedLinkUrl, setSavedLinkUrl] = useState<string | undefined>(undefined);
  const [linkFallbackNote, setLinkFallbackNote] = useState<string | undefined>(
    undefined
  );
  const [webViewUrl, setWebViewUrl] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);

  const addGarment = useAddGarment();
  const ingestUrl = useIngestUrl();

  const resetAndClose = () => {
    setName('');
    setBrand('');
    setProductUrl('');
    setSavedLinkUrl(undefined);
    setLinkFallbackNote(undefined);
    setWebViewUrl(null);
    setShowDetails(false);
    onClose();
  };

  const handleImportUrl = async () => {
    const extracted = optimizeProductUrl(productUrl);
    if (!extracted) return;
    if (extracted !== productUrl) {
      setProductUrl(extracted);
    }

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
      alert(
        'Link Import Failed',
        err instanceof Error ? err.message : 'Unable to process link',
        undefined,
        'error'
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
      alert(
        'Upload Failed',
        err instanceof Error ? err.message : 'Unable to save extracted product',
        undefined,
        'error'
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
        alert(
          'Permission Needed',
          `Please allow ${source} access to add clothes to your wardrobe.`,
          undefined,
          'warning'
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
      alert('Upload Failed', message, undefined, 'error');
    }
  };

  const busy = addGarment.isPending || ingestUrl.isPending;
  const canImport = !busy && productUrl.trim().length > 0;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="slide"
      onRequestClose={resetAndClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior="padding"
      >
        <Pressable style={styles.backdropDismiss} onPress={resetAndClose} />
        <GlassView variant="elevated" blur style={styles.sheet}>
          <View style={styles.handleBar} />
          <ScrollView
            {...SMOOTH_SCROLL_VIEW_PROPS}
            style={SMOOTH_WEB_SCROLL_STYLE}
          >
            <View style={styles.headerRow}>
              <View style={styles.headerCopy}>
                <Text style={styles.title}>Add Garment</Text>
                <Text style={styles.subtitle}>
                  AI auto-tags color, category, and fabric from your photo.
                </Text>
              </View>
              <Pressable
                onPress={resetAndClose}
                style={styles.closeIconBtn}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={18} color={palette.textSecondary} />
              </Pressable>
            </View>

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
              <View style={styles.captureRow}>
                <Pressable
                  onPress={() => void handlePick('camera')}
                  style={[
                    styles.captureTile,
                    !savedLinkUrl && styles.captureTilePrimary,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Take Photo"
                >
                  <View
                    style={[
                      styles.captureIconWrap,
                      !savedLinkUrl && styles.captureIconWrapPrimary,
                    ]}
                  >
                    <Ionicons
                      name="camera-outline"
                      size={22}
                      color={
                        !savedLinkUrl
                          ? palette.onSecondary
                          : palette.secondaryLight
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.captureLabel,
                      !savedLinkUrl && styles.captureLabelPrimary,
                    ]}
                  >
                    Take Photo
                  </Text>
                  <Text
                    style={[
                      styles.captureSub,
                      !savedLinkUrl && styles.captureSubPrimary,
                    ]}
                  >
                    Snap garment
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handlePick('gallery')}
                  style={[
                    styles.captureTile,
                    savedLinkUrl && styles.captureTilePrimary,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Choose from Gallery"
                >
                  <View
                    style={[
                      styles.captureIconWrap,
                      savedLinkUrl && styles.captureIconWrapPrimary,
                    ]}
                  >
                    <Ionicons
                      name="images-outline"
                      size={22}
                      color={
                        savedLinkUrl
                          ? palette.onSecondary
                          : palette.secondaryLight
                      }
                    />
                  </View>
                  <Text
                    style={[
                      styles.captureLabel,
                      savedLinkUrl && styles.captureLabelPrimary,
                    ]}
                  >
                    {savedLinkUrl ? 'Attach Screenshot' : 'Choose Gallery'}
                  </Text>
                  <Text
                    style={[
                      styles.captureSub,
                      savedLinkUrl && styles.captureSubPrimary,
                    ]}
                  >
                    {savedLinkUrl ? 'From screenshots' : 'Upload photos'}
                  </Text>
                </Pressable>
              </View>
            )}

            <Text style={styles.urlSectionLabel}>SMART LINK IMPORT</Text>
            <View style={styles.urlPillWrap}>
              <TextInput
                value={productUrl}
                onChangeText={(val) => {
                  const isPaste = val.length - productUrl.length > 2;
                  const nextVal =
                    isPaste && /(?:https?:\/\/|www\.)/i.test(val)
                      ? optimizeProductUrl(val)
                      : val;
                  setProductUrl(nextVal);
                  if (linkFallbackNote) setLinkFallbackNote(undefined);
                }}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="go"
                onSubmitEditing={() => {
                  if (canImport) void handleImportUrl();
                }}
                placeholder="Paste shopping URL"
                placeholderTextColor={palette.textMuted}
                style={styles.urlInput}
              />
              <Pressable
                disabled={!canImport}
                onPress={() => void handleImportUrl()}
                style={[styles.urlBtn, !canImport && styles.urlBtnDisabled]}
                accessibilityRole="button"
                accessibilityLabel="Import URL"
              >
                <Text style={styles.urlBtnText}>Import</Text>
              </Pressable>
            </View>

            {linkFallbackNote ? (
              <View style={styles.noteBanner}>
                <Text style={styles.noteText}>{linkFallbackNote}</Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => setShowDetails((prev) => !prev)}
              style={styles.detailsToggle}
            >
              <Text style={styles.detailsToggleText}>
                Optional details (Name & Brand)
              </Text>
              <Ionicons
                name={showDetails ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={palette.textSecondary}
              />
            </Pressable>

            {showDetails && (
              <View style={styles.detailsGroup}>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Custom name (AI fills if blank)"
                  placeholderTextColor={palette.textMuted}
                  style={styles.input}
                />
                <TextInput
                  value={brand}
                  onChangeText={setBrand}
                  placeholder="Brand (e.g. Zara, Uniqlo)"
                  placeholderTextColor={palette.textMuted}
                  style={styles.input}
                />
              </View>
            )}
          </ScrollView>
        </GlassView>
      </KeyboardAvoidingView>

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
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    maxHeight: '88%' as const,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 34,
    borderBottomWidth: 0,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 999,
    backgroundColor: p.glassBorderStrong,
    alignSelf: 'center' as const,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    justifyContent: 'space-between' as const,
    gap: 12,
    marginBottom: 16,
  },
  headerCopy: {
    flex: 1,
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
    lineHeight: 18,
  },
  closeIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 999,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  captureRow: {
    flexDirection: 'row' as const,
    gap: 10,
  },
  captureTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 12,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    alignItems: 'center' as const,
    gap: 6,
  },
  captureTilePrimary: {
    backgroundColor: p.secondary,
    borderColor: p.secondaryBorder,
  },
  captureIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: p.secondarySoft,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginBottom: 4,
  },
  captureIconWrapPrimary: {
    backgroundColor: 'rgba(11, 10, 11, 0.12)',
    borderColor: 'rgba(11, 10, 11, 0.18)',
  },
  captureLabel: {
    ...t.heading,
    color: p.secondaryLight,
    fontSize: 15,
  },
  captureLabelPrimary: {
    color: p.onSecondary,
  },
  captureSub: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 12,
  },
  captureSubPrimary: {
    color: 'rgba(11, 10, 11, 0.72)',
  },
  urlSectionLabel: {
    ...t.button,
    color: p.textSecondary,
    fontSize: 11,
    letterSpacing: 0.8,
    marginTop: 18,
    marginBottom: 8,
  },
  urlPillWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: p.primary,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 999,
    paddingLeft: 16,
    paddingRight: 5,
    paddingVertical: 5,
    marginBottom: 12,
    gap: 8,
  },
  urlInput: {
    ...t.body,
    flex: 1,
    color: p.textPrimary,
    fontSize: 14,
    paddingVertical: 7,
  },
  urlBtn: {
    backgroundColor: p.secondary,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 9,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  urlBtnDisabled: {
    opacity: 0.45,
  },
  urlBtnText: {
    ...t.button,
    color: p.onSecondary,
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
  detailsToggle: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'space-between' as const,
    paddingVertical: 10,
    paddingHorizontal: 2,
  },
  detailsToggleText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
  detailsGroup: {
    marginTop: 4,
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
    marginBottom: 10,
    fontSize: 14,
  },
  uploading: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 10,
    paddingVertical: 22,
  },
  uploadingText: {
    ...t.label,
    color: p.secondaryLight,
  },
});
