import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAddGarment } from '../hooks/useWardrobe';

interface AddItemSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AddItemSheet({ visible, onClose }: AddItemSheetProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const addGarment = useAddGarment();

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
        sourceType: source,
        name,
        brand,
      });

      setName('');
      setBrand('');
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to upload garment';
      Alert.alert('Upload Failed', message);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Add to DripOS Closet</Text>
          <Text style={styles.subtitle}>
            Photo is compressed on-device and auto-tagged by Gemini Vision.
          </Text>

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

          {addGarment.isPending ? (
            <View style={styles.uploading}>
              <ActivityIndicator color="#38BDF8" />
              <Text style={styles.uploadingText}>Compressing & uploading...</Text>
            </View>
          ) : (
            <View style={styles.buttons}>
              <Pressable
                onPress={() => void handlePick('camera')}
                style={[styles.btn, styles.primaryBtn]}
              >
                <Text style={styles.primaryBtnText}>Take Photo</Text>
              </Pressable>
              <Pressable
                onPress={() => void handlePick('gallery')}
                style={[styles.btn, styles.secondaryBtn]}
              >
                <Text style={styles.secondaryBtnText}>Choose from Gallery</Text>
              </Pressable>
            </View>
          )}

          <Pressable onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Cancel</Text>
          </Pressable>
        </View>
      </View>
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

