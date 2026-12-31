/**
 * Doorimate design system — light & dark theme palettes.
 * Dark mapping per the design brief (04/07 — SCREENS · DARK):
 * primary flips to #8E7BFF with ink-colored content on it.
 */

export interface ThemePalette {
  primary: string;
  /** Content color rendered on top of primary surfaces (buttons, pills). */
  onPrimary: string;
  primarySoft: string;
  primaryDark: string;
  ink: string;
  textSecondary: string;
  textTertiary: string;
  textMuted: string;
  placeholder: string;
  disabled: string;
  background: string;
  backgroundAlt: string;
  surface: string;
  surfaceAlt: string;
  hairline: string;
  divider: string;
  outline: string;
  track: string;
  dashed: string;
  tintIndigo: string;
  rarityCommon: string;
  rarityRare: string;
  rarityEpic: string;
  rarityLegendary: string;
  error: string;
  errorBg: string;
  warningBg: string;
  warningText: string;
  kakao: string;
  kakaoText: string;
  white: string;
}

export const lightPalette: ThemePalette = {
  primary: '#FF5A26',
  onPrimary: '#FFFFFF',
  primarySoft: '#FFF1EC',
  primaryDark: '#FF7A4D',
  ink: '#191F28',
  textSecondary: '#4E5968',
  textTertiary: '#6B7684',
  textMuted: '#8B95A1',
  placeholder: '#B0B8C1',
  disabled: '#D1D6DB',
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
  rarityCommon: '#6B7684',
  rarityRare: '#3182F6',
  rarityEpic: '#7C3AED',
  rarityLegendary: '#F59E0B',
  error: '#E11D48',
  errorBg: '#FFF1F2',
  warningBg: '#FFFBEB',
  warningText: '#B45309',
  kakao: '#FEE500',
  kakaoText: '#191600',
  white: '#FFFFFF',
};

export const darkPalette: ThemePalette = {
  primary: '#FF7A4D',
  onPrimary: '#121418',
  primarySoft: 'rgba(255,122,77,0.16)',
  primaryDark: '#FF7A4D',
  ink: '#F2F2F5',
  textSecondary: '#A0A0AC',
  textTertiary: '#8E8E9A',
  textMuted: '#8E8E9A',
  placeholder: '#71717D',
  disabled: '#4A4A54',
  background: '#0C0C11',
  backgroundAlt: '#16161D',
  surface: '#16161D',
  surfaceAlt: '#1E1E26',
  hairline: '#1E1E26',
  divider: '#24242E',
  outline: '#2E2E38',
  track: '#26262F',
  dashed: '#2E2E38',
  tintIndigo: '#141420',
  rarityCommon: '#8E8E9A',
  rarityRare: '#5B9BFF',
  rarityEpic: '#A66CF5',
  rarityLegendary: '#E0952A',
  error: '#E0685E',
  errorBg: 'rgba(201,69,59,0.18)',
  warningBg: 'rgba(224,149,42,0.16)',
  warningText: '#E0952A',
  kakao: '#FEE500',
  kakaoText: '#191600',
  white: '#FFFFFF',
};

export const rarityColorFor = (p: ThemePalette, rarity?: string): string => {
  switch ((rarity || '').toUpperCase()) {
    case 'LEGENDARY':
      return p.rarityLegendary;
    case 'EPIC':
      return p.rarityEpic;
    case 'RARE':
      return p.rarityRare;
    default:
      return p.rarityCommon;
  }
};
