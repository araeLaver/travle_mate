/**
 * Doorimate design system — unified typography tokens.
 * Single Korean+Latin sans-serif family (NotoSansKR) across the entire mobile app
 * for consistent weight, baseline, and fast startup.
 */
import { TextStyle } from 'react-native';

export const fonts = {
  regular: 'NotoSansKR_400Regular',
  medium: 'NotoSansKR_500Medium',
  semibold: 'NotoSansKR_500Medium',
  bold: 'NotoSansKR_700Bold',
  extrabold: 'NotoSansKR_700Bold',
  krRegular: 'NotoSansKR_400Regular',
  krMedium: 'NotoSansKR_500Medium',
  krBold: 'NotoSansKR_700Bold',
  display: 'NotoSansKR_700Bold',
  displaySemibold: 'NotoSansKR_700Bold',
} as const;

export const type = {
  /** Hero / display numerals */
  display: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.8,
  } as TextStyle,
  statNumber: {
    fontFamily: fonts.bold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.4,
  } as TextStyle,
  /** Page titles */
  title: {
    fontFamily: fonts.bold,
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.6,
  } as TextStyle,
  /** Section headings */
  heading: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 24,
    letterSpacing: -0.3,
  } as TextStyle,
  cardTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: -0.2,
  } as TextStyle,
  body: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 23,
    letterSpacing: -0.1,
  } as TextStyle,
  bodySmall: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
  } as TextStyle,
  caption: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 17,
  } as TextStyle,
  meta: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 15,
  } as TextStyle,
  button: {
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: -0.2,
  } as TextStyle,
  tabLabel: {
    fontFamily: fonts.bold,
    fontSize: 10,
    lineHeight: 13,
  } as TextStyle,
  badge: {
    fontFamily: fonts.bold,
    fontSize: 10,
    lineHeight: 13,
  } as TextStyle,
  eyebrow: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
  } as TextStyle,
} as const;
