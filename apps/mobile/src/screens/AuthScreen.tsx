import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AuthProviderButtons } from '../components/auth/AuthProviderButtons';
import {
  AuthWaveHeader,
  type AuthMode,
} from '../components/auth/AuthWaveHeader';
import { OtpVerificationModal } from '../components/auth/OtpVerificationModal';
import { ResetPasswordModal } from '../components/auth/ResetPasswordModal';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../lib/apiClient';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

interface AuthScreenProps {
  onBack: () => void;
}

export function AuthScreen({ onBack }: AuthScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { signIn, signUp, verifySignUpOtp, resendSignUpOtp, isSubmitting } =
    useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pendingOtpEmail, setPendingOtpEmail] = useState<string | null>(null);
  const [resetModalVisible, setResetModalVisible] = useState(false);

  const handleSubmit = async () => {
    try {
      if (mode === 'signin') {
        await signIn({ email, password });
      } else {
        if (password !== confirmPassword) {
          Alert.alert('Mismatch', 'Passwords do not match.');
          return;
        }
        const { email: pendingEmail } = await signUp({ name, email, password });
        setPendingOtpEmail(pendingEmail);
      }
    } catch (err) {
      if (
        err instanceof ApiRequestError &&
        err.code === 'EMAIL_NOT_VERIFIED'
      ) {
        const cleanEmail = email.trim().toLowerCase();
        await resendSignUpOtp(cleanEmail).catch(() => undefined);
        setPendingOtpEmail(cleanEmail);
        return;
      }

      Alert.alert(
        mode === 'signin' ? 'Sign In Failed' : 'Sign Up Failed',
        err instanceof Error ? err.message : 'Please check your details.'
      );
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <AuthWaveHeader
        mode={mode}
        onToggleMode={() =>
          setMode((prev) => (prev === 'signin' ? 'signup' : 'signin'))
        }
      />

      <ScrollView
        contentContainerStyle={styles.formContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {mode === 'signup' && (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Alex Mercer"
              placeholderTextColor={palette.textMuted}
              autoCapitalize="words"
              style={styles.input}
            />
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email</Text>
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
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={palette.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              style={styles.passwordInput}
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={18}
                color={palette.textSecondary}
              />
            </Pressable>
          </View>
        </View>

        {mode === 'signup' && (
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Confirm Password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="••••••••"
              placeholderTextColor={palette.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              style={styles.input}
            />
          </View>
        )}

        {mode === 'signin' && (
          <Pressable
            onPress={() => setResetModalVisible(true)}
            style={styles.forgotLink}
          >
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </Pressable>
        )}

        <Pressable
          disabled={isSubmitting}
          onPress={() => void handleSubmit()}
          style={styles.ctaOuter}
        >
          <LinearGradient
            colors={[palette.secondary, palette.secondaryLight]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.ctaGradientBorder}
          >
            <View style={styles.ctaInner}>
              {isSubmitting ? (
                <ActivityIndicator color={palette.textPrimary} />
              ) : (
                <>
                  <Ionicons
                    name={
                      mode === 'signin'
                        ? 'log-in-outline'
                        : 'person-add-outline'
                    }
                    size={18}
                    color={palette.textPrimary}
                  />
                  <Text style={styles.ctaText}>
                    {mode === 'signin' ? 'Sign In' : 'Create Account'}
                  </Text>
                </>
              )}
            </View>
          </LinearGradient>
        </Pressable>

        <AuthProviderButtons />

        <Pressable onPress={onBack} style={styles.backLink}>
          <Text style={styles.backText}>Back to Welcome</Text>
        </Pressable>
      </ScrollView>

      <OtpVerificationModal
        visible={Boolean(pendingOtpEmail)}
        email={pendingOtpEmail}
        busy={isSubmitting}
        onVerify={async (otp) => {
          if (!pendingOtpEmail) return;
          await verifySignUpOtp(pendingOtpEmail, otp);
          setPendingOtpEmail(null);
        }}
        onResend={async () => {
          if (!pendingOtpEmail) return;
          await resendSignUpOtp(pendingOtpEmail);
        }}
        onClose={() => setPendingOtpEmail(null)}
      />

      <ResetPasswordModal
        visible={resetModalVisible}
        initialEmail={email}
        onClose={() => setResetModalVisible(false)}
        onSuccess={(updatedEmail) => {
          setEmail(updatedEmail);
          setMode('signin');
        }}
      />
    </KeyboardAvoidingView>
  );
}

const createStyles = (p: GlobalPalette, t: GlobalTypography) => ({
  root: {
    flex: 1,
  },
  formContent: {
    paddingHorizontal: 24,
    paddingTop: 18,
    paddingBottom: 36,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    ...t.bodyMedium,
    color: p.textSecondary,
    fontSize: 13,
    textAlign: 'center' as const,
    marginBottom: 8,
  },
  input: {
    ...t.body,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 14,
    color: p.textPrimary,
    fontSize: 15,
    textAlign: 'center' as const,
  },
  passwordWrap: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    backgroundColor: p.glassSurface,
    borderWidth: 1,
    borderColor: p.glassBorder,
    borderRadius: 999,
    paddingLeft: 44,
    paddingRight: 14,
  },
  passwordInput: {
    ...t.body,
    flex: 1,
    paddingVertical: 14,
    color: p.textPrimary,
    fontSize: 15,
    textAlign: 'center' as const,
  },
  eyeBtn: {
    padding: 6,
  },
  ctaOuter: {
    marginTop: 12,
  },
  ctaGradientBorder: {
    borderRadius: 999,
    padding: 1.5,
  },
  ctaInner: {
    backgroundColor: p.primary,
    borderRadius: 999,
    paddingVertical: 14,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: 8,
  },
  ctaText: {
    ...t.button,
    color: p.textPrimary,
    fontSize: 15,
  },
  backLink: {
    alignItems: 'center' as const,
    marginTop: 22,
    paddingVertical: 8,
  },
  backText: {
    ...t.label,
    color: p.textMuted,
    fontSize: 12,
  },
  forgotLink: {
    alignItems: 'center' as const,
    marginBottom: 8,
  },
  forgotText: {
    ...t.label,
    color: p.secondaryLight,
    fontSize: 13,
  },
});

