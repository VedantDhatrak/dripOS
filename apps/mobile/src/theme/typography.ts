import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  Syne_600SemiBold,
  Syne_700Bold,
  Syne_800ExtraBold,
} from '@expo-google-fonts/syne';
import type { TextStyle } from 'react-native';

/**
 * Font assets loaded at startup via `useFonts(FONT_ASSETS)`.
 */
export const FONT_ASSETS = {
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
  Syne_600SemiBold,
  Syne_700Bold,
  Syne_800ExtraBold,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
};

export interface FontFamilyWeights {
  regular: string;
  medium?: string;
  semiBold?: string;
  bold: string;
  extraBold?: string;
}

export interface GlobalFontSeed {
  primary: FontFamilyWeights; // Headings & Display
  secondary: FontFamilyWeights; // Body, UI, Buttons, Chips, Metadata
}

/**
 * Single source of truth for DripOS's 2-tier typography system.
 * Change `primary` (headings) or `secondary` (everything else) here
 * to swap fonts across the entire application in an instant.
 */
export const GLOBAL_FONT_SEED: GlobalFontSeed = {
  primary: {
    regular: 'SpaceGrotesk_600SemiBold',
    semiBold: 'SpaceGrotesk_600SemiBold',
    bold: 'SpaceGrotesk_700Bold',
    extraBold: 'SpaceGrotesk_700Bold',
  },
  // Alternative preset (Syne):
  // primary: {
  //   regular: 'Syne_600SemiBold',
  //   semiBold: 'Syne_600SemiBold',
  //   bold: 'Syne_700Bold',
  //   extraBold: 'Syne_800ExtraBold',
  // },
  secondary: {
    regular: 'PlusJakartaSans_400Regular',
    medium: 'PlusJakartaSans_500Medium',
    semiBold: 'PlusJakartaSans_600SemiBold',
    bold: 'PlusJakartaSans_700Bold',
  },
};

export interface GlobalTypography {
  seed: GlobalFontSeed;
  // Primary (Headings & Titles)
  display: TextStyle;
  heading: TextStyle;
  subheading: TextStyle;
  // Secondary (Everything else)
  body: TextStyle;
  bodyMedium: TextStyle;
  label: TextStyle;
  button: TextStyle;
}

/**
 * Global typography generator.
 * Maps semantic text roles to `primary` (headings) and `secondary` (UI/body)
 * without conflicting `fontWeight` overrides so Android & iOS render custom fonts cleanly.
 */
export function createGlobalTypography(
  seed: GlobalFontSeed = GLOBAL_FONT_SEED
): GlobalTypography {
  return {
    seed,
    display: { fontFamily: seed.primary.extraBold ?? seed.primary.bold },
    heading: { fontFamily: seed.primary.bold },
    subheading: { fontFamily: seed.primary.semiBold ?? seed.primary.regular },
    body: { fontFamily: seed.secondary.regular },
    bodyMedium: { fontFamily: seed.secondary.medium ?? seed.secondary.regular },
    label: { fontFamily: seed.secondary.semiBold ?? seed.secondary.bold },
    button: { fontFamily: seed.secondary.bold },
  };
}

