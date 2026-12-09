import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface AuthUser {
  name: string;
  email: string;
}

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
  user: AuthUser | null;
  isSubmitting: boolean;
  signIn: (payload: SignInPayload) => Promise<void>;
  signUp: (payload: SignUpPayload) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const signIn = useCallback(async ({ email, password }: SignInPayload) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    setIsSubmitting(true);
    try {
      // Part-A local preview; Part-B will wire POST /api/v1/auth/login + SecureStore
      await new Promise((r) => setTimeout(r, 250));
      const fallbackName = cleanEmail.split('@')[0] || 'DripOS User';
      setUser({ name: fallbackName, email: cleanEmail });
    } finally {
      setIsSubmitting(false);
    }
  }, []);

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
        // Part-A local preview; Part-B will wire POST /api/v1/auth/register + SecureStore
        await new Promise((r) => setTimeout(r, 250));
        setUser({ name: cleanName, email: cleanEmail });
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const signOut = useCallback(() => {
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(user),
      user,
      isSubmitting,
      signIn,
      signUp,
      signOut,
    }),
    [user, isSubmitting, signIn, signUp, signOut]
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

