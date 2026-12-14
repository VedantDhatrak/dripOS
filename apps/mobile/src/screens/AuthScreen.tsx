import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { useDialog } from '../context/DialogContext';
import { ApiRequestError } from '../lib/apiClient';
import {
  SMOOTH_SCROLL_VIEW_PROPS,
  SMOOTH_WEB_SCROLL_STYLE,
} from '../lib/scrollConfig';
import type { GlobalPalette } from '../theme/palette';
import { useTheme, useThemedStyles } from '../theme/ThemeProvider';
import type { GlobalTypography } from '../theme/typography';

interface AuthScreenProps {
  onBack: () => void;
}

export function AuthScreen({ onBack }: AuthScreenProps) {
  const { palette } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { alert } = useDialog();
  const { signIn, signUp, verifySignUpOtp, resendSignUpOtp, isSubmitting } =
    useAuth();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<
    'name' | 'email' | 'password' | 'confirm' | null
  >(null);
  const [pendingOtpEmail, setPendingOtpEmail] = useState<string | null>(null);
  const [resetModalVisible, setResetModalVisible] = useState(false);

  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmRef = useRef<ComponentRef<typeof TextInput>>(null);

  const passwordMismatch =
    mode === 'signup' &&
    confirmPassword.length > 0 &&
    password !== confirmPassword;

  const handleSubmit = async () => {
    try {
      if (mode === 'signin') {
        await signIn({ email, password });
      } else {
        if (password !== confirmPassword) {
          alert('Mismatch', 'Passwords do not match.', undefined, 'error');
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

      alert(
        mode === 'signin' ? 'Sign In Failed' : 'Sign Up Failed',
        err instanceof Error ? err.message : 'Please check your details.',
        undefined,
        'error'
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
        onSelectMode={setMode}
      />

      <ScrollView
        {...SMOOTH_SCROLL_VIEW_PROPS}
        style={SMOOTH_WEB_SCROLL_STYLE}
        contentContainerStyle={styles.formContent}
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
              textContentType="name"
              autoComplete="name"
              returnKeyType="next"
              onFocus={() => setFocusedField('name')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => emailRef.current?.focus()}
              style={[
                styles.input,
                focusedField === 'name' && styles.inputFocused,
              ]}
            />
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            ref={emailRef}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={palette.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            autoComplete="email"
            returnKeyType="next"
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            onSubmitEditing={() => passwordRef.current?.focus()}
            style={[
              styles.input,
              focusedField === 'email' && styles.inputFocused,
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Password</Text>
          <View
            style={[
              styles.passwordWrap,
              focusedField === 'password' && styles.inputFocused,
            ]}
          >
            <TextInput
              ref={passwordRef}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={palette.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              textContentType={mode === 'signin' ? 'password' : 'newPassword'}
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              returnKeyType={mode === 'signup' ? 'next' : 'done'}
              onFocus={() => setFocusedField('password')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => {
                if (mode === 'signup') {
                  confirmRef.current?.focus();
                } else {
                  void handleSubmit();
                }
              }}
              style={styles.passwordInput}
            />
            <Pressable
              onPress={() => setShowPassword((prev) => !prev)}
              style={styles.eyeBtn}
              accessibilityRole="button"
              accessibilityLabel={
                showPassword ? 'Hide password' : 'Show password'
              }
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
              ref={confirmRef}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="••••••••"
              placeholderTextColor={palette.textMuted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              textContentType="newPassword"
              autoComplete="new-password"
              returnKeyType="done"
              onFocus={() => setFocusedField('confirm')}
              onBlur={() => setFocusedField(null)}
              onSubmitEditing={() => void handleSubmit()}
              style={[
                styles.input,
                focusedField === 'confirm' && styles.inputFocused,
                passwordMismatch && styles.inputError,
              ]}
            />
            {passwordMismatch && (
              <Text style={styles.errorText}>Passwords do not match</Text>
            )}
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

        <AuthProviderButtons mode={mode} />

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
  inputFocused: {
    borderColor: p.secondaryBorder,
    backgroundColor: p.glassElevated,
  },
  inputError: {
    borderColor: p.dangerBorder,
  },
  errorText: {
    ...t.bodyMedium,
    color: p.danger,
    fontSize: 12,
    textAlign: 'center' as const,
    marginTop: 6,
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

