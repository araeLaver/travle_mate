/**
 * WCAG AA+ compliant Badge component
 */

import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

export type BadgeTone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'neutral';

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  backgroundColor?: string;
  textColor?: string;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  tone = 'neutral',
  backgroundColor,
  textColor,
  size = 'sm',
  style,
}) => {
  const { theme } = useTheme();
  const { colors } = theme;

  const toneMap: Record<BadgeTone, { bg: string; text: string }> = {
    primary: { bg: colors.primarySoft, text: colors.primary },
    success: { bg: colors.successBg, text: colors.successText },
    warning: { bg: colors.warningBg, text: colors.warningText },
    error: { bg: colors.errorBg, text: colors.errorText },
    info: { bg: colors.infoBg, text: colors.infoText },
    neutral: { bg: colors.surfaceMuted, text: colors.textSecondary },
  };

  const resolved = toneMap[tone];

  return (
    <View
      style={[
        styles.container,
        size === 'md' ? styles.md : styles.sm,
        { backgroundColor: backgroundColor || resolved.bg },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          size === 'md' ? styles.textMd : styles.textSm,
          { color: textColor || resolved.text },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    borderRadius: 999,
  },
  sm: {
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  md: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  text: {
    fontWeight: '700',
  },
  textSm: {
    fontSize: 12,
    lineHeight: 16,
  },
  textMd: {
    fontSize: 13,
    lineHeight: 18,
  },
});

export default Badge;
