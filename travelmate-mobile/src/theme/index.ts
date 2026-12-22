/**
 * TravelMate (Fryndo) Mobile Design System
 * WCAG AA (4.5:1+) compliant Light & Dark color tokens, typography, spacing, and helpers
 */

export interface ThemeColors {
  // Brand
  primary: string;
  primaryHover: string;
  primarySoft: string;
  primaryBorder: string;
  onPrimary: string;
  onPrimaryMuted: string;
  accent: string;
  accentSoft: string;

  // Surfaces
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  overlay: string;

  // Borders
  border: string;
  borderStrong: string;
  divider: string;

  // Text (All >= 4.5:1 on background/surface)
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;
  placeholder: string;

  // Semantic
  success: string;
  successBg: string;
  successText: string;
  warning: string;
  warningBg: string;
  warningText: string;
  error: string;
  errorBg: string;
  errorText: string;
  info: string;
  infoBg: string;
  infoText: string;

  // Tab bar & Navigation
  tabBarBg: string;
  tabBarBorder: string;
  tabActive: string;
  tabActiveBg: string;
  tabInactive: string;
  headerBg: string;
  headerText: string;

  // Input
  inputBg: string;
  inputBorder: string;
  inputFocusBorder: string;

  // Skeleton
  skeletonBase: string;
  skeletonHighlight: string;

  // Star rating
  starFilled: string;
  starEmpty: string;
}

export interface RarityBadgeStyle {
  bg: string;
  text: string;
  softBg: string;
  softText: string;
  dot: string;
}

export const lightColors: ThemeColors = {
  // Brand — Indigo 600 (#4F46E5) gives 6.3:1 contrast with white text
  primary: '#4F46E5',
  primaryHover: '#4338CA',
  primarySoft: '#EEF2FF',
  primaryBorder: '#C7D2FE',
  onPrimary: '#FFFFFF',
  onPrimaryMuted: '#E0E7FF', // 5.1:1 on #4F46E5
  accent: '#2563EB',
  accentSoft: '#DBEAFE',

  // Surfaces
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  overlay: 'rgba(15, 23, 42, 0.55)',

  // Borders
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  divider: '#E2E8F0',

  // Text — WCAG AA+ on #FFFFFF and #F8FAFC
  textPrimary: '#0F172A', // ~17.8:1
  textSecondary: '#334155', // ~10.2:1
  textMuted: '#475569', // ~7.2:1 (replaces low-contrast #9CA3AF 2.5:1)
  textInverse: '#FFFFFF',
  placeholder: '#64748B', // ~4.7:1 on white

  // Semantic
  success: '#047857', // 5.5:1 with white
  successBg: '#DCFCE7',
  successText: '#065F46', // 7.3:1 on #DCFCE7
  warning: '#B45309', // 5.0:1 with white
  warningBg: '#FEF3C7',
  warningText: '#92400E', // 6.9:1 on #FEF3C7
  error: '#DC2626', // 4.8:1 with white
  errorBg: '#FEE2E2',
  errorText: '#991B1B', // 7.8:1 on #FEE2E2
  info: '#1D4ED8', // 6.7:1 with white
  infoBg: '#DBEAFE',
  infoText: '#1E40AF', // 7.4:1 on #DBEAFE

  // Tab bar & Navigation
  tabBarBg: '#FFFFFF',
  tabBarBorder: '#E2E8F0',
  tabActive: '#4F46E5',
  tabActiveBg: '#EEF2FF',
  tabInactive: '#475569',
  headerBg: '#FFFFFF',
  headerText: '#0F172A',

  // Input
  inputBg: '#F8FAFC',
  inputBorder: '#CBD5E1',
  inputFocusBorder: '#4F46E5',

  // Skeleton
  skeletonBase: '#E2E8F0',
  skeletonHighlight: '#F1F5F9',

  // Star rating
  starFilled: '#D97706',
  starEmpty: '#CBD5E1',
};

export const darkColors: ThemeColors = {
  // Brand
  primary: '#6366F1',
  primaryHover: '#818CF8',
  primarySoft: '#1E1B4B',
  primaryBorder: '#4338CA',
  onPrimary: '#FFFFFF',
  onPrimaryMuted: '#E0E7FF',
  accent: '#60A5FA',
  accentSoft: '#1E3A8A',

  // Surfaces
  background: '#0F172A',
  surface: '#1E293B',
  surfaceElevated: '#283548',
  surfaceMuted: '#1E293B',
  overlay: 'rgba(2, 6, 23, 0.72)',

  // Borders
  border: '#334155',
  borderStrong: '#475569',
  divider: '#334155',

  // Text — WCAG AA+ on #0F172A and #1E293B
  textPrimary: '#F8FAFC', // ~16.5:1
  textSecondary: '#E2E8F0', // ~13.0:1
  textMuted: '#CBD5E1', // ~10.4:1
  textInverse: '#0F172A',
  placeholder: '#94A3B8', // ~5.6:1 on #1E293B

  // Semantic
  success: '#10B981',
  successBg: '#064E3B',
  successText: '#A7F3D0',
  warning: '#F59E0B',
  warningBg: '#451A03',
  warningText: '#FDE68A',
  error: '#EF4444',
  errorBg: '#450A0A',
  errorText: '#FECACA',
  info: '#3B82F6',
  infoBg: '#1E3A8A',
  infoText: '#BFDBFE',

  // Tab bar & Navigation
  tabBarBg: '#1E293B',
  tabBarBorder: '#334155',
  tabActive: '#A5B4FC',
  tabActiveBg: '#312E81',
  tabInactive: '#94A3B8',
  headerBg: '#1E293B',
  headerText: '#F8FAFC',

  // Input
  inputBg: '#0F172A',
  inputBorder: '#475569',
  inputFocusBorder: '#818CF8',

  // Skeleton
  skeletonBase: '#334155',
  skeletonHighlight: '#475569',

  // Star rating
  starFilled: '#FBBF24',
  starEmpty: '#475569',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '800' as const, letterSpacing: -0.5 },
  h1: { fontSize: 26, lineHeight: 34, fontWeight: '700' as const, letterSpacing: -0.3 },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.2 },
  h3: { fontSize: 17, lineHeight: 24, fontWeight: '600' as const },
  body: { fontSize: 15, lineHeight: 22, fontWeight: '400' as const },
  bodyMedium: { fontSize: 15, lineHeight: 22, fontWeight: '500' as const },
  bodySmall: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500' as const },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' as const },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '600' as const },
} as const;

export const layout = {
  minTouchSize: 44,
  hitSlop: { top: 8, bottom: 8, left: 8, right: 8 },
  screenPadding: 20,
} as const;

export const shadows = {
  sm: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
} as const;

export interface AppTheme {
  isDark: boolean;
  colors: ThemeColors;
  spacing: typeof spacing;
  radii: typeof radii;
  typography: typeof typography;
  layout: typeof layout;
  shadows: typeof shadows;
}

export const lightTheme: AppTheme = {
  isDark: false,
  colors: lightColors,
  spacing,
  radii,
  typography,
  layout,
  shadows,
};

export const darkTheme: AppTheme = {
  isDark: true,
  colors: darkColors,
  spacing,
  radii,
  typography,
  layout,
  shadows,
};

/**
 * WCAG AA+ compliant rarity badge styles
 * Solid bg + white text all >= 5.0:1; softBg + softText all >= 6.0:1
 */
export function getRarityStyle(rarity: string, isDark = false): RarityBadgeStyle {
  const key = rarity?.toUpperCase() || 'COMMON';
  if (isDark) {
    const darkMap: Record<string, RarityBadgeStyle> = {
      COMMON: { bg: '#475569', text: '#F8FAFC', softBg: '#334155', softText: '#E2E8F0', dot: '#94A3B8' },
      UNCOMMON: { bg: '#047857', text: '#FFFFFF', softBg: '#064E3B', softText: '#A7F3D0', dot: '#34D399' },
      RARE: { bg: '#1D4ED8', text: '#FFFFFF', softBg: '#1E3A8A', softText: '#BFDBFE', dot: '#60A5FA' },
      EPIC: { bg: '#6D28D9', text: '#FFFFFF', softBg: '#4C1D95', softText: '#DDD6FE', dot: '#A78BFA' },
      LEGENDARY: { bg: '#B45309', text: '#FFFFFF', softBg: '#451A03', softText: '#FDE68A', dot: '#FBBF24' },
    };
    return darkMap[key] || darkMap.COMMON;
  }

  const lightMap: Record<string, RarityBadgeStyle> = {
    COMMON: { bg: '#475569', text: '#FFFFFF', softBg: '#F1F5F9', softText: '#334155', dot: '#64748B' },
    UNCOMMON: { bg: '#047857', text: '#FFFFFF', softBg: '#DCFCE7', softText: '#065F46', dot: '#059669' },
    RARE: { bg: '#1D4ED8', text: '#FFFFFF', softBg: '#DBEAFE', softText: '#1E40AF', dot: '#2563EB' },
    EPIC: { bg: '#6D28D9', text: '#FFFFFF', softBg: '#EDE9FE', softText: '#5B21B6', dot: '#7C3AED' },
    LEGENDARY: { bg: '#B45309', text: '#FFFFFF', softBg: '#FEF3C7', softText: '#92400E', dot: '#D97706' },
  };
  return lightMap[key] || lightMap.COMMON;
}

/**
 * WCAG AA+ compliant trust level badge styles
 */
export function getTrustStyle(level: string, isDark = false): { label: string; bg: string; text: string } {
  const key = level?.toUpperCase() || 'NEWCOMER';
  if (isDark) {
    const darkMap: Record<string, { label: string; bg: string; text: string }> = {
      NEWCOMER: { label: '새싹', bg: '#334155', text: '#E2E8F0' },
      BRONZE: { label: '브론즈', bg: '#431407', text: '#FDBA74' },
      SILVER: { label: '실버', bg: '#334155', text: '#F1F5F9' },
      GOLD: { label: '골드', bg: '#451A03', text: '#FDE68A' },
      PLATINUM: { label: '플래티넘', bg: '#4C1D95', text: '#DDD6FE' },
    };
    return darkMap[key] || darkMap.NEWCOMER;
  }

  const lightMap: Record<string, { label: string; bg: string; text: string }> = {
    NEWCOMER: { label: '새싹', bg: '#F1F5F9', text: '#334155' },
    BRONZE: { label: '브론즈', bg: '#FFEDD5', text: '#9A3412' },
    SILVER: { label: '실버', bg: '#E2E8F0', text: '#1E293B' },
    GOLD: { label: '골드', bg: '#FEF3C7', text: '#92400E' },
    PLATINUM: { label: '플래티넘', bg: '#EDE9FE', text: '#5B21B6' },
  };
  return lightMap[key] || lightMap.NEWCOMER;
}
