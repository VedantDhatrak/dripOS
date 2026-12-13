export interface GlassMorphismConfig {
  enabled: boolean;
  surfaceTint: string;
  surfaceOpacity: number;
  elevatedOpacity: number;
  barOpacity: number;
  borderTint: string;
  borderOpacity: number;
  borderStrongOpacity: number;
  blurIntensity: number;
  blurTint: 'dark' | 'light' | 'default';
}

export interface GlobalColorSeed {
  primary: string;
  secondary: string;
  tertiary: string;
  glassMorphism: GlassMorphismConfig;
}

/**
 * Single source of truth for DripOS's 3-color palette + Glass Morphism switch.
 * - `primary`: app canvas / background color
 * - `secondary`: brand / CTA / active accent color
 * - `tertiary`: surface / card & supporting color (used directly when glassMorphism.enabled is false)
 * - `glassMorphism.enabled`: set `true` to activate or `false` to deactivate Glass Morphism
 */
export const GLOBAL_COLOR_SEED: GlobalColorSeed = {
  primary: '#0B0A0B',
  secondary: '#C6AF88',
  tertiary: '#8E867B',
  glassMorphism: {
    enabled: true, // true = Glass Morphism active, false = solid tertiary surfaces
    surfaceTint: '#EFE9DF',
    surfaceOpacity: 0.08,
    elevatedOpacity: 0.96,
    barOpacity: 0.95,
    borderTint: '#D6C29F',
    borderOpacity: 0.16,
    borderStrongOpacity: 0.26,
    blurIntensity: 28,
    blurTint: 'dark',
  },
};



function parseHex(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
        .split('')
        .map((c) => c + c)
        .join('')
      : clean.slice(0, 6);

  const num = Number.parseInt(normalized, 16);
  if (Number.isNaN(num)) {
    return { r: 5, g: 5, b: 5 };
  }
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function toHex({ r, g, b }: { r: number; g: number; b: number }): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = parseHex(hex);
  const clamped = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHex(hexA);
  const b = parseHex(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return toHex({
    r: a.r * (1 - w) + b.r * w,
    g: a.g * (1 - w) + b.g * w,
    b: a.b * (1 - w) + b.b * w,
  });
}

function isLightHex(hex: string): boolean {
  const { r, g, b } = parseHex(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62;
}

export interface GlobalPalette {
  // Core 3 colors + Glass Morphism config
  primary: string;
  secondary: string;
  tertiary: string;
  glassMorphism: GlassMorphismConfig;

  // Derived Primary tokens
  primaryElevated: string;
  backdrop: string;

  // Derived Secondary tokens (all auto-update when `secondary` changes)
  secondaryLight: string;
  secondarySoft: string;
  secondaryGlow: string;
  secondaryBorder: string;
  onSecondary: string;

  // Derived Tertiary & Surface tokens (glass when enabled, solid `tertiary` when disabled)
  tertiaryElevated: string;
  tertiaryBorder: string;
  glassSurface: string;
  glassElevated: string;
  glassBar: string;
  glassBorder: string;
  glassBorderStrong: string;
  glassInnerHighlight: string;

  // Typography & neutral tokens
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  white: string;

  // Semantic status tokens
  success: string;
  successSoft: string;
  successBorder: string;
  warning: string;
  warningSoft: string;
  warningBorder: string;
  danger: string;
  dangerSoft: string;
  dangerBorder: string;
}

/**
 * Global color palette generator.
 * Derives the entire application's surfaces, borders, glows, and contrast tokens
 * from the 3-tier seed (`primary`, `secondary`, `tertiary`).
 */
export function createGlobalPalette(
  seed: GlobalColorSeed = GLOBAL_COLOR_SEED
): GlobalPalette {
  const secondaryLight = mixHex(seed.secondary, '#FFFFFF', 0.42);
  const secondaryBorderHex = mixHex(seed.secondary, '#FFFFFF', 0.35);
  const tertiaryElevated = mixHex(seed.tertiary, '#FFFFFF', 0.06);
  const tertiaryBorder = withAlpha(mixHex(seed.tertiary, '#FFFFFF', 0.28), 0.38);
  const tertiaryBorderStrong = withAlpha(
    mixHex(seed.tertiary, '#FFFFFF', 0.4),
    0.5
  );
  const glassEnabled = seed.glassMorphism.enabled;
  const smokedElevatedBase = mixHex(seed.primary, '#1E1B1D', 0.92);
  const smokedBarBase = mixHex(seed.primary, '#151315', 0.92);

  return {
    primary: seed.primary,
    secondary: seed.secondary,
    tertiary: seed.tertiary,
    glassMorphism: seed.glassMorphism,

    primaryElevated: mixHex(seed.primary, '#FFFFFF', 0.05),
    backdrop: withAlpha(seed.primary, 0.88),

    secondaryLight,
    secondarySoft: withAlpha(seed.secondary, 0.22),
    secondaryGlow: withAlpha(seed.secondary, 0.3),
    secondaryBorder: withAlpha(secondaryBorderHex, 0.52),
    onSecondary: isLightHex(seed.secondary) ? '#050505' : '#F8FAFC',

    tertiaryElevated,
    tertiaryBorder,
    glassSurface: glassEnabled
      ? withAlpha(
        seed.glassMorphism.surfaceTint,
        seed.glassMorphism.surfaceOpacity
      )
      : seed.tertiary,
    glassElevated: glassEnabled
      ? withAlpha(
        smokedElevatedBase,
        seed.glassMorphism.elevatedOpacity
      )
      : tertiaryElevated,
    glassBar: glassEnabled
      ? withAlpha(smokedBarBase, seed.glassMorphism.barOpacity)
      : seed.tertiary,
    glassBorder: glassEnabled
      ? withAlpha(
        seed.glassMorphism.borderTint,
        seed.glassMorphism.borderOpacity
      )
      : tertiaryBorder,
    glassBorderStrong: glassEnabled
      ? withAlpha(
        seed.glassMorphism.borderTint,
        seed.glassMorphism.borderStrongOpacity
      )
      : tertiaryBorderStrong,
    glassInnerHighlight: glassEnabled
      ? withAlpha(seed.glassMorphism.surfaceTint, 0.08)
      : withAlpha(seed.tertiary, 0.25),

    textPrimary: '#F5F0E8',
    textSecondary: '#A69E92',
    textMuted: '#726B62',
    white: '#FFFFFF',

    success: '#10B981',
    successSoft: 'rgba(16, 185, 129, 0.18)',
    successBorder: 'rgba(16, 185, 129, 0.42)',
    warning: '#F59E0B',
    warningSoft: 'rgba(245, 158, 11, 0.18)',
    warningBorder: 'rgba(245, 158, 11, 0.42)',
    danger: '#EF4444',
    dangerSoft: 'rgba(239, 68, 68, 0.18)',
    dangerBorder: 'rgba(239, 68, 68, 0.42)',
  };
}

