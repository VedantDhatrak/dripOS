import { File, Paths } from 'expo-file-system';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface ExtractedWebViewProduct {
  imageUri: string;
  title?: string;
  brand?: string;
  finalUrl: string;
}

interface WebViewProductExtractorModalProps {
  visible: boolean;
  url: string | null;
  onExtracted: (result: ExtractedWebViewProduct) => void;
  onClose: () => void;
}

const EXTRACTOR_JS = `
(function() {
  try {
    var title = null;
    var brand = null;
    var imageUrl = null;

    var scripts = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < scripts.length; i++) {
      try {
        var data = JSON.parse(scripts[i].textContent || '');
        var items = Array.isArray(data) ? data : (data['@graph'] || [data]);
        for (var j = 0; j < items.length; j++) {
          var node = items[j];
          var type = node && node['@type'];
          var isProduct = Array.isArray(type) ? type.indexOf('Product') !== -1 : type === 'Product';
          if (isProduct) {
            if (node.name && !title) title = String(node.name).trim();
            if (node.brand && !brand) brand = typeof node.brand === 'string' ? node.brand : (node.brand.name || null);
            if (node.image && !imageUrl) imageUrl = Array.isArray(node.image) ? node.image[0] : node.image;
          }
        }
      } catch (e) {}
    }

    var metaImg = document.querySelector('meta[property="og:image"], meta[name="twitter:image"]');
    if (!imageUrl && metaImg && metaImg.content) imageUrl = metaImg.content;

    var metaTitle = document.querySelector('meta[property="og:title"], meta[name="twitter:title"]');
    if (!title && metaTitle && metaTitle.content) title = metaTitle.content;
    if (!title) {
      var h1 = document.querySelector('h1');
      if (h1 && h1.innerText) title = h1.innerText.trim();
    }
    if (!title && document.title) title = document.title.trim();

    if (!imageUrl) {
      var imgs = Array.from(document.querySelectorAll('img'));
      var best = null;
      var bestArea = 0;
      for (var k = 0; k < imgs.length; k++) {
        var img = imgs[k];
        var src = img.currentSrc || img.src || img.getAttribute('data-src');
        if (!src || src.indexOf('data:') === 0) continue;
        var rect = img.getBoundingClientRect();
        var area = rect.width * rect.height;
        if (rect.width >= 140 && rect.height >= 140 && area > bestArea) {
          bestArea = area;
          best = src;
        }
      }
      imageUrl = best;
    }

    var source = metaImg || scripts.length > 0 ? 'meta' : 'dom';

    if (imageUrl) {
      imageUrl = new URL(imageUrl, window.location.href).href;
    }

    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'extracted',
      source: source,
      title: title ? String(title).slice(0, 100) : null,
      brand: brand ? String(brand).slice(0, 60) : null,
      imageUrl: imageUrl || null,
      finalUrl: window.location.href
    }));
  } catch (err) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'error',
      message: String(err && err.message ? err.message : err)
    }));
  }
})();
true;
`;

export function WebViewProductExtractorModal({
  visible,
  url,
  onExtracted,
  onClose,
}: WebViewProductExtractorModalProps) {
  const webViewRef = useRef<WebView<{}>>(null);
  const [downloading, setDownloading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const autoAttemptedRef = useRef(false);

  if (!visible || !url) {
    return null;
  }

  const handleMessage = async (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as {
        type: string;
        source?: 'meta' | 'dom';
        title?: string | null;
        brand?: string | null;
        imageUrl?: string | null;
        finalUrl?: string;
      };

      if (payload.type !== 'extracted') return;
      if (!payload.imageUrl) return;
      // Avoid auto-grabbing generic error-page graphics; require user tap on "Grab Fit" for DOM-only fallbacks.
      if (autoAttemptedRef.current && payload.source !== 'meta') return;

      if (downloading) return;
      setDownloading(true);

      const targetFile = new File(
        Paths.cache,
        `dripos-web-${Date.now()}.jpg`
      );
      const downloaded = await File.downloadFileAsync(
        payload.imageUrl,
        targetFile,
        { idempotent: true }
      );

      setDownloading(false);
      onExtracted({
        imageUri: downloaded.uri,
        title: payload.title ?? undefined,
        brand: payload.brand ?? undefined,
        finalUrl: payload.finalUrl ?? url,
      });
    } catch (err) {
      setDownloading(false);
      Alert.alert(
        'Grab Failed',
        err instanceof Error
          ? err.message
          : 'Could not download product image. Try taking a screenshot instead.'
      );
    }
  };

  const triggerManualGrab = () => {
    autoAttemptedRef.current = false;
    webViewRef.current?.injectJavaScript(EXTRACTOR_JS);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.toolbar}>
          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Back</Text>
          </Pressable>
          <View style={styles.titleBox}>
            <Text style={styles.toolbarTitle}>In-App Browser Fallback</Text>
            <Text numberOfLines={1} style={styles.urlPreview}>
              {url}
            </Text>
          </View>
          <Pressable
            disabled={downloading}
            onPress={triggerManualGrab}
            style={styles.grabBtn}
          >
            <Text style={styles.grabText}>
              {downloading ? 'Saving...' : 'Grab Fit'}
            </Text>
          </Pressable>
        </View>

        {(pageLoading || downloading) && (
          <View style={styles.statusBanner}>
            <ActivityIndicator color="#38BDF8" size="small" />
            <Text style={styles.statusText}>
              {downloading
                ? 'Downloading product image...'
                : 'Loading store page — tap "Grab Fit" once product appears'}
            </Text>
          </View>
        )}

        <WebView<{}>
          ref={webViewRef}
          source={{ uri: url }}
          style={styles.webview}
          javaScriptEnabled
          domStorageEnabled
          onLoadStart={() => setPageLoading(true)}
          onLoadEnd={() => {
            setPageLoading(false);
            if (!autoAttemptedRef.current) {
              autoAttemptedRef.current = true;
              setTimeout(() => {
                webViewRef.current?.injectJavaScript(EXTRACTOR_JS);
              }, 900);
            }
          }}
          onMessage={(e: WebViewMessageEvent) => void handleMessage(e)}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0A0A0D',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#141418',
    borderBottomWidth: 1,
    borderBottomColor: '#27272F',
    gap: 10,
  },
  closeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: '#1E1E26',
  },
  closeText: {
    color: '#E4E4E7',
    fontWeight: '600',
    fontSize: 13,
  },
  titleBox: {
    flex: 1,
  },
  toolbarTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  urlPreview: {
    color: '#9CA3AF',
    fontSize: 11,
  },
  grabBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  grabText: {
    color: '#09090B',
    fontWeight: '800',
    fontSize: 13,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#172536',
  },
  statusText: {
    color: '#93C5FD',
    fontSize: 12,
    flex: 1,
  },
  webview: {
    flex: 1,
  },
});

