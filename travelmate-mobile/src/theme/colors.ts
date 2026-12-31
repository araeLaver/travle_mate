/**
 * Doorimate design system — color tokens.
 * Source of truth: repo-root DESIGN.md (Toss TDS + Karrot SEED Korean consumer palette).
 */

export const palette = {
  // Brand (Warm Coral Orange — replaces generic AI purple)
  primary: '#FF5A26',
  primarySoft: '#FFF1EC',
  primaryDark: '#FF7A4D', // dark-mode primary; content on it is ink, not white

  // Ink / text (Toss TDS hierarchy)
  ink: '#191F28',
  textSecondary: '#4E5968',
  textTertiary: '#6B7684',
  textMuted: '#8B95A1',
  placeholder: '#B0B8C1',
  disabled: '#D1D6DB',

  // Surfaces (light)
  background: '#FFFFFF',
  backgroundAlt: '#F9FAFB',
  surface: '#F4F5F7',
  surfaceAlt: '#ECEEF2',
  hairline: '#F2F4F6',
  divider: '#ECEEF2',
  outline: '#E5E8EB',
  track: '#E5E8EB',
  dashed: '#D1D6DB',
  tintIndigo: '#FFF6F3',

  // Rarity
  rarityCommon: '#6B7684',
  rarityRare: '#3182F6',
  rarityEpic: '#7C3AED',
  rarityLegendary: '#F59E0B',

  // Semantic
  error: '#C9453B',
  errorBg: '#FDECEC',
  warningBg: '#FDF3E4',
  warningText: '#8A6A32',
  kakao: '#FEE500',
  kakaoText: '#191600',
  white: '#FFFFFF',

  // Dark surfaces
  darkBackground: '#0C0C11',
  darkSurface: '#16161D',
  darkSurface2: '#1A1A22',
  darkElevated: '#1E1E26',
  darkLine: '#26262F',
  darkTextPrimary: '#F2F2F5',
  darkTextSecondary: '#A0A0AC',
  darkTextMuted: '#8E8E9A',
  darkInactive: '#71717D',
} as const;

export const rarityColor = (rarity?: string): string => {
  switch ((rarity || '').toUpperCase()) {
    case 'LEGENDARY':
      return palette.rarityLegendary;
    case 'EPIC':
      return palette.rarityEpic;
    case 'RARE':
      return palette.rarityRare;
    default:
      return palette.rarityCommon;
  }
};

export type Palette = typeof palette;
