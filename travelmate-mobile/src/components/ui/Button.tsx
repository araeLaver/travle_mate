/**
 * Accessible, high-contrast Button component
 */

import React from 'react';
import {
  TouchableOpacity,
  Text,
  ActivityIndicator,
  StyleSheet,
  ViewStyle,
  TextStyle,
  StyleProp,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  style,
  textStyle,
  accessibilityLabel,
  accessibilityHint,
  testID,
}) => {
  const { theme } = useTheme();
  const { colors, radii, layout } = theme;
  const isDisabled = disabled || loading;

  const heightMap: Record<ButtonSize, number> = {
    sm: layout.minTouchSize,
    md: 48,
    lg: 54,
  };

  const fontSizeMap: Record<ButtonSize, number> = {
    sm: 14,
    md: 16,
    lg: 17,
  };

  const getColors = (): { bg: string; text: string; border?: string } => {
    switch (variant) {
      case 'primary':
        return { bg: colors.primary, text: colors.onPrimary };
      case 'secondary':
        return { bg: colors.primarySoft, text: colors.primary, border: colors.primaryBorder };
      case 'outline':
        return { bg: colors.surface, text: colors.textPrimary, border: colors.borderStrong };
      case 'ghost':
        return { bg: 'transparent', text: colors.primary };
      case 'danger':
        return { bg: colors.errorBg, text: colors.errorText, border: colors.error };
    }
  };

  const palette = getColors();

  return (
    <TouchableOpacity
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      activeOpacity={0.78}
      disabled={isDisabled}
      onPress={onPress}
      hitSlop={layout.hitSlop}
      style={[
        styles.base,
        {
          minHeight: heightMap[size],
          borderRadius: radii.md,
          backgroundColor: palette.bg,
          borderWidth: palette.border ? 1 : 0,
          borderColor: palette.border,
          opacity: isDisabled ? 0.55 : 1,
        },
        fullWidth && styles.fullWidth,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <>
          {icon ? <Text style={[styles.icon, { fontSize: fontSizeMap[size] }]}>{icon}</Text> : null}
          <Text
            style={[
              styles.text,
              { color: palette.text, fontSize: fontSizeMap[size] },
              textStyle,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  icon: {
    lineHeight: 20,
  },
  text: {
    fontWeight: '600',
  },
});

export default Button;
