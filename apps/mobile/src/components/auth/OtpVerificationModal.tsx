import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { GlobalPalette } from '../../theme/palette';
import { useTheme, useThemedStyles } from '../../theme/ThemeProvider';
import type { GlobalTypography } from '../../theme/typography';
import { GlassView } from '../GlassView';

interface OtpVerificationModalProps {
  visible: boolean;
  email: string | null;
  busy: boolean;
  onVerify: (otp: string) => Promise<void>;
  onResend: () => Promise<void>;
  onClose: () => void;
}

export function OtpVerificationModal({
  visible,
  email,
  busy,
  onVerify,
  onResend,
  onClose,
}: OtpVerificationModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [otp, setOtp] = useState('');
  const [resending, setResending] = useState(false);

  const handleVerify = async () => {
    const clean = otp.replace(/\D/g, '').slice(0, 6);
    if (clean.length !== 6) {
      Alert.alert('Invalid Code', 'Enter the 6-digit OTP from your email.');
      return;
    }
    try {
      await onVerify(clean);
      setOtp('');
    } catch (err) {
      Alert.alert(
        'Verification Failed',
        err instanceof Error ? err.message : 'Unable to verify code'
      );
    }
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await onResend();
      Alert.alert('Code Sent', 'A new 6-digit OTP has been sent to your email.');
    } catch (err) {
      Alert.alert(
        'Resend Failed',
        err instanceof Error ? err.message : 'Could not resend OTP'
      );
    } finally {
      setResending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <GlassView variant="elevated" blur style={styles.sheet}>
          <Text style={styles.title}>Verify Your Email</Text>
          <Text style={styles.subtitle}>
            Enter the 6-digit OTP sent to {email ?? 'your email'}.
          </Text>

          <TextInput
            value={otp}
            onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="000000"
            placeholderTextColor={palette.textMuted}
            style={styles.otpInput}
          />

          <Pressable
            disabled={busy}
            onPress={() => void handleVerify()}
            style={styles.verifyBtn}
          >
            {busy ? (
              <ActivityIndicator color={palette.onSecondary} />
            ) : (
              <Text style={styles.verifyText}>Verify & Continue</Text>
            )}
          </Pressable>

          <View style={styles.footerRow}>
            <Pressable
              disabled={resending || busy}
              onPress={() => void handleResend()}
            >
              <Text style={styles.resendText}>
                {resending ? 'Sending...' : 'Resend OTP'}
              </Text>
            </Pressable>
            <Pressable onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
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
    borderRadius: 20,
    padding: 22,
  },
  title: {
    ...t.heading,
    color: p.textPrimary,
    fontSize: 20,
    marginBottom: 6,
  },
  subtitle: {
    ...t.body,
    color: p.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 18,
  },
  otpInput: {
    ...t.display,
    backgroundColor: p.primary,
    color: p.textPrimary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 26,
    letterSpacing: 10,
    textAlign: 'center' as const,
    marginBottom: 16,
  },
  verifyBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center' as const,
  },
  verifyText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
  footerRow: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    marginTop: 16,
    paddingHorizontal: 4,
  },
  resendText: {
    ...t.button,
    color: p.secondaryLight,
    fontSize: 13,
  },
  cancelText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
});

