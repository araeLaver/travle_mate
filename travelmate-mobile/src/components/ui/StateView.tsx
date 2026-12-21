/**
 * Unified Empty / Error / Permission State View with clear recovery CTA
 */

import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Button } from './Button';

export interface StateViewProps {
  icon: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const StateView: React.FC<StateViewProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  style,
}) => {
  const { theme } = useTheme();
  const { colors, radii } = theme;

  return (
    <View
      accessible
      accessibilityRole="text"
      style={[
        styles.container,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.lg,
        },
        style,
      ]}
    >
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: colors.primarySoft },
        ]}
      >
        <Text style={styles.icon} accessibilityElementsHidden>
          {icon}
        </Text>
      </View>

      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>

      {description ? (
        <Text style={[styles.description, { color: colors.textMuted }]}>
          {description}
        </Text>
      ) : null}

      {actionLabel && onAction ? (
        <View style={styles.actions}>
          <Button
            title={actionLabel}
            onPress={onAction}
            variant="primary"
            size="md"
            style={styles.ctaButton}
          />
          {secondaryActionLabel && onSecondaryAction ? (
            <Button
              title={secondaryActionLabel}
              onPress={onSecondaryAction}
              variant="outline"
              size="md"
              style={styles.ctaButton}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    paddingHorizontal: 24,
  },
  regular: {
    paddingVertical: 36,
  },
  compact: {
    paddingVertical: 24,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  icon: {
    fontSize: 28,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: 4,
  },
  actions: {
    marginTop: 18,
    width: '100%',
    gap: 10,
    alignItems: 'center',
  },
  ctaButton: {
    minWidth: 180,
  },
});

export default StateView;
