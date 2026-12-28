/**
 * Small inline banner shown when a screen is displaying the last saved
 * (cached) courses instead of fresh network data.
 * Uses warning tokens: #92400E on #FEF3C7 (6.9:1) / #FDE68A on #451A03 (light on dark, >10:1).
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { formatSavedAgo } from '../services/courseCache';

interface Props {
  savedAt: number | null;
  onRetry?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const CACHED_BANNER_TITLE = '오프라인 — 마지막 저장된 코스';

const CachedDataBanner: React.FC<Props> = ({ savedAt, onRetry, style }) => {
  const { theme } = useTheme();
  const { colors, radii, layout } = theme;
  const title = CACHED_BANNER_TITLE;
  const savedLabel = savedAt ? `${formatSavedAgo(savedAt)} 저장됨` : null;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        {
          backgroundColor: colors.warningBg,
          borderColor: colors.warning,
          borderRadius: radii.md,
        },
        style,
      ]}
      testID="cached-data-banner"
    >
      <Text style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">
        📦
      </Text>
      <View
        style={styles.textWrap}
        accessible
        accessibilityRole="alert"
        accessibilityLabel={savedLabel ? `${title}, ${savedLabel}` : title}
      >
        <Text style={[styles.title, { color: colors.warningText }]}>{title}</Text>
        {savedLabel && (
          <Text style={[styles.subtitle, { color: colors.warningText }]}>{savedLabel}</Text>
        )}
      </View>
      {onRetry && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="최신 코스 다시 불러오기"
          onPress={onRetry}
          hitSlop={layout.hitSlop}
          style={[styles.retry, { borderColor: colors.warningText, minHeight: 36 }]}
        >
          <Text style={[styles.retryText, { color: colors.warningText }]}>새로고침</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  icon: {
    fontSize: 16,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  retry: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

export default CachedDataBanner;
