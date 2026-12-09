import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, TextInput, View } from 'react-native';
import { getApiSettings, updateApiSettings } from '../config/apiConfig';
import { useAuth } from '../context/AuthContext';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';
import { GlassView } from './GlassView';

interface ApiSettingsModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function ApiSettingsModal({
  visible,
  onClose,
  onSaved,
}: ApiSettingsModalProps) {
  const { palette } = useTheme();
  const { user, signOut } = useAuth();
  const styles = useThemedStyles(createStyles);
  const [baseUrl, setBaseUrl] = useState('');
  const [token, setToken] = useState('');

  useEffect(() => {
    if (visible) {
      const current = getApiSettings();
      setBaseUrl(current.baseUrl);
      setToken(current.token);
    }
  }, [visible]);

  const handleSave = () => {
    updateApiSettings({ baseUrl, token });
    onSaved();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <GlassView variant="elevated" blur style={styles.sheet}>
          <Text style={styles.title}>API Connection</Text>
          <Text style={styles.hint}>
            Points to your local DripOS Express server (default port 4000).
          </Text>

          <Text style={styles.label}>API Base URL</Text>
          <TextInput
            value={baseUrl}
            onChangeText={setBaseUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.x.x:4000"
            placeholderTextColor={palette.textMuted}
            style={styles.input}
          />

          <Text style={styles.label}>Bearer Token</Text>
          <TextInput
            value={token}
            onChangeText={setToken}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            placeholder="API_SECRET_TOKEN"
            placeholderTextColor={palette.textMuted}
            style={styles.input}
          />

          <View style={styles.actions}>
            {user ? (
              <Pressable
                onPress={() => {
                  onClose();
                  signOut();
                }}
                style={styles.signOutBtn}
              >
                <Text style={styles.signOutText}>Sign Out</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveText}>Save & Reconnect</Text>
            </Pressable>
          </View>
        </GlassView>
      </View>
    </Modal>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  backdrop: {
    flex: 1,
    backgroundColor: p.backdrop,
    justifyContent: 'center' as const,
    padding: 20,
  },
  sheet: {
    borderRadius: 16,
    padding: 20,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 18,
    marginBottom: 4,
  },
  hint: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    marginBottom: 16,
  },
  label: {
    ...t.label,
    color: p.textPrimary,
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
    paddingVertical: 10,
    marginBottom: 14,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row' as const,
    justifyContent: 'flex-end' as const,
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelText: {
    ...t.label,
    color: p.textSecondary,
  },
  saveBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveText: {
    ...t.button,
    color: p.onSecondary,
  },
  signOutBtn: {
    marginRight: 'auto' as const,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: p.dangerBorder,
    backgroundColor: p.dangerSoft,
  },
  signOutText: {
    ...t.label,
    color: p.danger,
  },
});
