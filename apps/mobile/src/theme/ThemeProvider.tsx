import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  StyleSheet,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import {
  createGlobalPalette,
  GLOBAL_COLOR_SEED,
  type GlobalColorSeed,
  type GlobalPalette,
} from './palette';
import {
  createGlobalTypography,
  GLOBAL_FONT_SEED,
  type GlobalFontSeed,
  type GlobalTypography,
} from './typography';

export interface ThemeContextValue {
  seed: GlobalColorSeed;
  palette: GlobalPalette;
  fontSeed: GlobalFontSeed;
  typography: GlobalTypography;
  updateSeed: (patch: Partial<GlobalColorSeed>) => void;
  resetSeed: () => void;
  updateFontSeed: (patch: Partial<GlobalFontSeed>) => void;
  resetFontSeed: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [seed, setSeed] = useState<GlobalColorSeed>(GLOBAL_COLOR_SEED);
  const [fontSeed, setFontSeed] = useState<GlobalFontSeed>(GLOBAL_FONT_SEED);

  const updateSeed = useCallback((patch: Partial<GlobalColorSeed>) => {
    setSeed((prev) => ({
      ...prev,
      ...patch,
      glassMorphism: patch.glassMorphism
        ? { ...prev.glassMorphism, ...patch.glassMorphism }
        : prev.glassMorphism,
    }));
  }, []);

  const resetSeed = useCallback(() => {
    setSeed(GLOBAL_COLOR_SEED);
  }, []);

  const updateFontSeed = useCallback((patch: Partial<GlobalFontSeed>) => {
    setFontSeed((prev) => ({
      ...prev,
      ...patch,
    }));
  }, []);

  const resetFontSeed = useCallback(() => {
    setFontSeed(GLOBAL_FONT_SEED);
  }, []);

  const palette = useMemo(() => createGlobalPalette(seed), [seed]);
  const typography = useMemo(
    () => createGlobalTypography(fontSeed),
    [fontSeed]
  );

  const value = useMemo<ThemeContextValue>(
    () => ({
      seed,
      palette,
      fontSeed,
      typography,
      updateSeed,
      resetSeed,
      updateFontSeed,
      resetFontSeed,
    }),
    [
      seed,
      palette,
      fontSeed,
      typography,
      updateSeed,
      resetSeed,
      updateFontSeed,
      resetFontSeed,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function useThemedStyles<T extends NamedStyles<T>>(
  factory: (palette: GlobalPalette, typography: GlobalTypography) => T
): T {
  const { palette, typography } = useTheme();
  return useMemo(
    () => StyleSheet.create(factory(palette, typography)),
    [palette, typography, factory]
  );
}
