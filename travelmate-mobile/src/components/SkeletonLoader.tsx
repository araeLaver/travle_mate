/**
 * Theme-aware Skeleton Loading Components
 */

import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

const SkeletonBlock: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 16,
  borderRadius = 6,
  style,
}) => {
  const { theme } = useTheme();
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: theme.colors.skeletonBase,
          opacity,
        },
        style,
      ]}
    />
  );
};

export const CardSkeleton: React.FC = () => {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ]}
    >
      <SkeletonBlock width={48} height={48} borderRadius={24} />
      <View style={styles.cardContent}>
        <SkeletonBlock width="60%" height={14} />
        <SkeletonBlock width="42%" height={12} style={styles.mt6} />
      </View>
    </View>
  );
};

export const LocationCardSkeleton: React.FC = () => {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.locationCard,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ]}
    >
      <SkeletonBlock width="100%" height={120} borderRadius={0} />
      <View style={styles.locationContent}>
        <SkeletonBlock width="70%" height={15} />
        <SkeletonBlock width="90%" height={12} style={styles.mt6} />
        <SkeletonBlock width="35%" height={12} style={styles.mt6} />
      </View>
    </View>
  );
};

export const GridCardSkeleton: React.FC = () => {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.gridCard,
        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
      ]}
    >
      <SkeletonBlock width="100%" height={120} borderRadius={0} />
      <View style={styles.gridContent}>
        <SkeletonBlock width="80%" height={13} />
        <SkeletonBlock width="55%" height={11} style={styles.mt6} />
      </View>
    </View>
  );
};

export const ProfileSkeleton: React.FC = () => (
  <View style={styles.profile}>
    <SkeletonBlock width={72} height={72} borderRadius={36} />
    <View style={styles.profileInfo}>
      <SkeletonBlock width={120} height={18} />
      <SkeletonBlock width={160} height={14} style={styles.mt6} />
    </View>
  </View>
);

export const StatsSkeleton: React.FC = () => {
  const { theme } = useTheme();
  return (
    <View style={styles.statsRow}>
      {[1, 2, 3].map((i) => (
        <View
          key={i}
          style={[
            styles.statItem,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <SkeletonBlock width={40} height={20} />
          <SkeletonBlock width={50} height={12} style={styles.mt6} />
        </View>
      ))}
    </View>
  );
};

export const HomeSkeleton: React.FC = () => {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.homeHeader, { paddingTop: Math.max(insets.top, 16) + 16 }]}>
        <SkeletonBlock width={180} height={22} />
        <SkeletonBlock width="85%" height={14} style={styles.mt6} />
      </View>
      <StatsSkeleton />
      <View style={styles.section}>
        <SkeletonBlock width={100} height={16} />
        <View style={styles.quickRow}>
          {[1, 2, 3].map((i) => (
            <View
              key={i}
              style={[
                styles.quickItem,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}
            >
              <SkeletonBlock width={44} height={44} borderRadius={22} />
              <SkeletonBlock width={52} height={12} style={styles.mt6} />
            </View>
          ))}
        </View>
      </View>
      <View style={styles.section}>
        <SkeletonBlock width={120} height={16} />
        <View style={styles.mt12}>
          {[1, 2, 3].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </View>
      </View>
    </View>
  );
};

export const ListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => {
  const { theme } = useTheme();
  return (
    <View style={[styles.listContainer, { backgroundColor: theme.colors.background }]}>
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </View>
  );
};

export { SkeletonBlock };
export default SkeletonBlock;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mt6: {
    marginTop: 8,
  },
  mt12: {
    marginTop: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  cardContent: {
    flex: 1,
    marginLeft: 12,
  },
  locationCard: {
    width: 220,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    marginRight: 12,
  },
  locationContent: {
    padding: 12,
  },
  gridCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
    margin: 4,
  },
  gridContent: {
    padding: 10,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 24,
  },
  profileInfo: {
    marginLeft: 16,
    flex: 1,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginTop: 16,
  },
  statItem: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  homeHeader: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  quickItem: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
  },
  listContainer: {
    flex: 1,
    width: '100%',
    padding: 16,
  },
});
