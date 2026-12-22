/**
 * Accessible FormInput component with focus highlight, password toggle, and inline validation
 */

import React, { useState, forwardRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

export interface FormInputProps extends TextInputProps {
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  secureToggle?: boolean;
  showCharCount?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  rightElement?: React.ReactNode;
}

export const FormInput = forwardRef<TextInput, FormInputProps>(
  (
    {
      label,
      required = false,
      error,
      helperText,
      secureToggle = false,
      secureTextEntry,
      showCharCount = false,
      maxLength,
      value,
      multiline,
      containerStyle,
      style,
      rightElement,
      onFocus,
      onBlur,
      ...rest
    },
    ref
  ) => {
    const { theme } = useTheme();
    const { colors, radii, layout } = theme;
    const [focused, setFocused] = useState(false);
    const [hidden, setHidden] = useState(Boolean(secureTextEntry || secureToggle));

    const borderColor = error
      ? colors.error
      : focused
      ? colors.inputFocusBorder
      : colors.inputBorder;

    return (
      <View style={[styles.wrapper, containerStyle]}>
        {label ? (
          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              {label}
              {required ? <Text style={{ color: colors.error }}> *</Text> : null}
            </Text>
            {showCharCount && maxLength ? (
              <Text style={[styles.charCount, { color: colors.textMuted }]}>
                {(value?.length || 0)}/{maxLength}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: colors.inputBg,
              borderColor,
              borderWidth: focused || error ? 1.5 : 1,
              borderRadius: radii.md,
              minHeight: multiline ? 104 : 50,
              alignItems: multiline ? 'flex-start' : 'center',
            },
          ]}
        >
          <TextInput
            ref={ref}
            value={value}
            maxLength={maxLength}
            multiline={multiline}
            secureTextEntry={secureToggle ? hidden : secureTextEntry}
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={rest.accessibilityLabel || label || rest.placeholder}
            style={[
              styles.input,
              { color: colors.textPrimary },
              multiline && styles.multilineInput,
              style,
            ]}
            onFocus={(e) => {
              setFocused(true);
              onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              onBlur?.(e);
            }}
            {...rest}
          />

          {secureToggle ? (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={hidden ? '비밀번호 표시' : '비밀번호 숨기기'}
              hitSlop={layout.hitSlop}
              onPress={() => setHidden((prev) => !prev)}
              style={styles.toggleButton}
            >
              <Text style={[styles.toggleText, { color: colors.primary }]}>
                {hidden ? '보기' : '숨김'}
              </Text>
            </TouchableOpacity>
          ) : rightElement ? (
            <View style={styles.rightSlot}>{rightElement}</View>
          ) : null}
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[styles.errorText, { color: colors.errorText }]}
          >
            {error}
          </Text>
        ) : helperText ? (
          <Text style={[styles.helperText, { color: colors.textMuted }]}>
            {helperText}
          </Text>
        ) : null}
      </View>
    );
  }
);

FormInput.displayName = 'FormInput';

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  charCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  inputContainer: {
    flexDirection: 'row',
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 12,
  },
  multilineInput: {
    minHeight: 96,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  toggleButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: -6,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  rightSlot: {
    marginLeft: 8,
    justifyContent: 'center',
  },
  errorText: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 5,
  },
  helperText: {
    fontSize: 12,
    marginTop: 5,
  },
});

export default FormInput;
