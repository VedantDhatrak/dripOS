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
import { Platform } from 'react-native';

const SHUFFLE_CLOSET_KEY = 'dripos_pref_shuffle_closet';

interface PreferencesContextValue {
  shuffleCloset: boolean;
  setShuffleCloset: (enabled: boolean) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

async function readStoredFlag(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      return typeof window !== 'undefined'
        ? window.localStorage.getItem(key)
        : null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeStoredFlag(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, value);
      }
      return;
    }
    await SecureStore.setItemAsync(key, value);
  } catch {
    // Non-fatal: preference remains active in memory for this session.
  }
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [shuffleCloset, setShuffleClosetState] = useState(true);

  useEffect(() => {
    let active = true;
    void readStoredFlag(SHUFFLE_CLOSET_KEY).then((stored) => {
      if (!active || stored === null) return;
      setShuffleClosetState(stored !== 'false');
    });
    return () => {
      active = false;
    };
  }, []);

  const setShuffleCloset = useCallback((enabled: boolean) => {
    setShuffleClosetState(enabled);
    void writeStoredFlag(SHUFFLE_CLOSET_KEY, enabled ? 'true' : 'false');
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({ shuffleCloset, setShuffleCloset }),
    [shuffleCloset, setShuffleCloset]
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) {
    throw new Error('usePreferences must be used inside PreferencesProvider');
  }
  return ctx;
}

