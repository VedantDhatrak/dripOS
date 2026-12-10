import type { AuthSessionResponse, AuthUser } from '@dripos/shared';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { updateApiSettings } from '../config/apiConfig';
import {
  fetchCurrentUser,
  loginUser,
  resendOtp,
  signupUser,
  verifySignupOtp,
} from '../lib/apiClient';

const STORAGE_TOKEN_KEY = 'dripos_auth_jwt';
const STORAGE_USER_KEY = 'dripos_auth_user';

export interface SignInPayload {
  email: string;
  password: string;
}

export interface SignUpPayload {
  name: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  isAuthenticated: boolean;
  isRestoring: boolean;
  user: AuthUser | null;
  isSubmitting: boolean;
  signIn: (payload: SignInPayload) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<{ email: string }>;
  verifySignUpOtp: (email: string, otp: string) => Promise<void>;
  resendSignUpOtp: (email: string) => Promise<string>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const persistSession = useCallback(async (session: AuthSessionResponse) => {
    updateApiSettings({ token: session.token });
    setUser(session.user);
    await Promise.all([
      SecureStore.setItemAsync(STORAGE_TOKEN_KEY, session.token),
      SecureStore.setItemAsync(STORAGE_USER_KEY, JSON.stringify(session.user)),
    ]);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [savedToken, savedUserRaw] = await Promise.all([
          SecureStore.getItemAsync(STORAGE_TOKEN_KEY),
          SecureStore.getItemAsync(STORAGE_USER_KEY),
        ]);

        if (savedToken && savedUserRaw) {
          updateApiSettings({ token: savedToken });
          const parsedUser = JSON.parse(savedUserRaw) as AuthUser;
          if (active) setUser(parsedUser);

          // Refresh user profile in background; clear if JWT expired/invalid
          try {
            const freshUser = await fetchCurrentUser();
            if (active) setUser(freshUser);
          } catch (err) {
            const status = (err as { status?: number })?.status;
            if (status === 401 && active) {
              setUser(null);
              await SecureStore.deleteItemAsync(STORAGE_TOKEN_KEY);
              await SecureStore.deleteItemAsync(STORAGE_USER_KEY);
            }
          }
        }
      } catch {
        // Ignore storage errors on startup
      } finally {
        if (active) setIsRestoring(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(
    async ({ email, password }: SignInPayload) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!EMAIL_REGEX.test(cleanEmail)) {
        throw new Error('Please enter a valid email address.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      setIsSubmitting(true);
      try {
        const session = await loginUser({ email: cleanEmail, password });
        await persistSession(session);
      } finally {
        setIsSubmitting(false);
      }
    },
    [persistSession]
  );

  const signUp = useCallback(
    async ({ name, email, password }: SignUpPayload) => {
      const cleanName = name.trim();
      const cleanEmail = email.trim().toLowerCase();
      if (cleanName.length < 2) {
        throw new Error('Please enter your name (at least 2 characters).');
      }
      if (!EMAIL_REGEX.test(cleanEmail)) {
        throw new Error('Please enter a valid email address.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters.');
      }

      setIsSubmitting(true);
      try {
        const res = await signupUser({
          name: cleanName,
          email: cleanEmail,
          password,
        });
        return { email: res.email };
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const verifySignUpOtp = useCallback(
    async (email: string, otp: string) => {
      setIsSubmitting(true);
      try {
        const session = await verifySignupOtp({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
        });
        await persistSession(session);
      } finally {
        setIsSubmitting(false);
      }
    },
    [persistSession]
  );

  const resendSignUpOtp = useCallback(async (email: string) => {
    const res = await resendOtp({
      email: email.trim().toLowerCase(),
      purpose: 'signup',
    });
    return res.message;
  }, []);

  const signOut = useCallback(async () => {
    setUser(null);
    updateApiSettings({ token: '' });
    await Promise.all([
      SecureStore.deleteItemAsync(STORAGE_TOKEN_KEY),
      SecureStore.deleteItemAsync(STORAGE_USER_KEY),
    ]);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(user),
      isRestoring,
      user,
      isSubmitting,
      signIn,
      signUp,
      verifySignUpOtp,
      resendSignUpOtp,
      signOut,
    }),
    [
      user,
      isRestoring,
      isSubmitting,
      signIn,
      signUp,
      verifySignUpOtp,
      resendSignUpOtp,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
