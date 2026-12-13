import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useDialog } from '../../context/DialogContext';
import { forgotPassword, resetPassword } from '../../lib/apiClient';
import type { GlobalPalette } from '../../theme/palette';
import { useTheme, useThemedStyles } from '../../theme/ThemeProvider';
import type { GlobalTypography } from '../../theme/typography';
import { GlassView } from '../GlassView';

interface ResetPasswordModalProps {
  visible: boolean;
  initialEmail?: string;
  onClose: () => void;
  onSuccess: (email: string) => void;
}

export function ResetPasswordModal({
  visible,
  initialEmail = '',
  onClose,
  onSuccess,
}: ResetPasswordModalProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();

  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible && initialEmail) {
      setEmail(initialEmail);
    }
  }, [visible, initialEmail]);

  const resetAndClose = () => {
    setStep('email');
    setOtp('');
    setNewPassword('');
    onClose();
  };

  const handleSendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      alert('Invalid Email', 'Enter your account email address.', undefined, 'error');
      return;
    }

    setBusy(true);
    try {
      const res = await forgotPassword({ email: cleanEmail });
      alert('Reset Code Sent', res.message, undefined, 'success');
      setStep('reset');
    } catch (err) {
      alert(
        'Error',
        err instanceof Error ? err.message : 'Unable to send reset code',
        undefined,
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      alert('Invalid Code', 'Enter the 6-digit OTP from your email.', undefined, 'error');
      return;
    }
    if (newPassword.length < 6) {
      alert('Weak Password', 'New password must be at least 6 characters.', undefined, 'error');
      return;
    }

    setBusy(true);
    try {
      const res = await resetPassword({
        email: cleanEmail,
        otp: cleanOtp,
        newPassword,
      });
      alert('Password Updated', res.message, undefined, 'success');
      onSuccess(cleanEmail);
      resetAndClose();
    } catch (err) {
      alert(
        'Reset Failed',
        err instanceof Error ? err.message : 'Could not reset password',
        undefined,
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={resetAndClose}
    >
      <View style={styles.backdrop}>
        <GlassView variant="elevated" blur style={styles.sheet}>
          <Text style={styles.title}>Reset Password</Text>
          <Text style={styles.subtitle}>
            {step === 'email'
              ? 'Enter your email to receive a 6-digit password reset OTP.'
              : `Enter the 6-digit OTP sent to ${email.trim().toLowerCase()} and your new password.`}
          </Text>

          {step === 'email' ? (
            <>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={palette.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
              <Pressable
                disabled={busy}
                onPress={() => void handleSendOtp()}
                style={styles.primaryBtn}
              >
                {busy ? (
                  <ActivityIndicator color={palette.onSecondary} />
                ) : (
                  <Text style={styles.primaryText}>Send Reset OTP</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                value={otp}
                onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="6-digit OTP"
                placeholderTextColor={palette.textMuted}
                style={styles.input}
              />
              <TextInput
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="New password (min 6 chars)"
                placeholderTextColor={palette.textMuted}
                secureTextEntry
                autoCapitalize="none"
                style={styles.input}
              />
              <Pressable
                disabled={busy}
                onPress={() => void handleReset()}
                style={styles.primaryBtn}
              >
                {busy ? (
                  <ActivityIndicator color={palette.onSecondary} />
                ) : (
                  <Text style={styles.primaryText}>Update Password</Text>
                )}
              </Pressable>
            </>
          )}

          <Pressable onPress={resetAndClose} style={styles.cancelBtn}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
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
    marginBottom: 16,
  },
  input: {
    ...t.body,
    backgroundColor: p.primary,
    color: p.textPrimary,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: p.secondary,
    borderWidth: 1,
    borderColor: p.secondaryBorder,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center' as const,
    marginTop: 4,
  },
  primaryText: {
    ...t.button,
    color: p.onSecondary,
    fontSize: 15,
  },
  cancelBtn: {
    alignItems: 'center' as const,
    paddingVertical: 12,
    marginTop: 6,
  },
  cancelText: {
    ...t.label,
    color: p.textSecondary,
    fontSize: 13,
  },
});

