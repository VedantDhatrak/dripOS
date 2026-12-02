import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getApiSettings, updateApiSettings } from '../config/apiConfig';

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
        <View style={styles.sheet}>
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
            placeholderTextColor="#52525B"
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
            placeholderTextColor="#52525B"
            style={styles.input}
          />

          <View style={styles.actions}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSave} style={styles.saveBtn}>
              <Text style={styles.saveText}>Save & Reconnect</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  sheet: {
    backgroundColor: '#141418',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#27272F',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  hint: {
    color: '#9CA3AF',
    fontSize: 13,
    marginBottom: 16,
  },
  label: {
    color: '#D4D4D8',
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
    paddingVertical: 10,
    marginBottom: 14,
    fontSize: 14,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelText: {
    color: '#A1A1AA',
    fontWeight: '600',
  },
  saveBtn: {
    backgroundColor: '#38BDF8',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveText: {
    color: '#09090B',
    fontWeight: '700',
  },
});

