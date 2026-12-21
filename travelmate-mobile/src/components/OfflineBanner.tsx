/**
 * Offline Banner Component for TravelMate Mobile
 * Shows network status when offline or syncing with SafeArea & WCAG AA contrast
 */

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useOffline } from '../contexts/OfflineContext';

interface Props {
  showPendingCount?: boolean;
  onSyncPress?: () => void;
}

const OfflineBanner: React.FC<Props> = ({ showPendingCount = true, onSyncPress }) => {
  const { isOnline, pendingActionsCount, syncPendingActions } = useOffline();
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(-80)).current;
  const [isSyncing, setIsSyncing] = React.useState(false);

  const isVisible = !isOnline || (showPendingCount && pendingActionsCount > 0);

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: isVisible ? 0 : -80,
      duration: 280,
      useNativeDriver: true,
    }).start();
  }, [isVisible, slideAnim]);

  const handleSync = async () => {
    if (isSyncing || !isOnline) return;

    setIsSyncing(true);
    try {
      await syncPendingActions();
      onSyncPress?.();
    } catch (error) {
      console.error('Sync failed:', error);
    } finally {
      setIsSyncing(false);
    }
  };

  const getBannerContent = () => {
    if (!isOnline) {
      return {
        backgroundColor: '#B91C1C', // 6.4:1 contrast with white
        icon: '📡',
        message: '오프라인 모드',
        subMessage: '인터넷 연결을 확인해주세요',
        showSync: false,
      };
    }

    if (showPendingCount && pendingActionsCount > 0) {
      return {
        backgroundColor: '#B45309', // 5.0:1 contrast with white
        icon: '🔄',
        message: `동기화 대기 중 (${pendingActionsCount}개)`,
        subMessage: '동기화 버튼을 눌러 최신 상태를 반영하세요',
        showSync: true,
      };
    }

    return null;
  };

  const content = getBannerContent();
  if (!content) return null;

  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        {
          backgroundColor: content.backgroundColor,
          paddingTop: Math.max(insets.top, 12) + 6,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.contentWrapper}>
        <Text style={styles.icon} accessibilityElementsHidden>
          {content.icon}
        </Text>
        <View style={styles.textContainer}>
          <Text style={styles.message}>{content.message}</Text>
          <Text style={styles.subMessage}>{content.subMessage}</Text>
        </View>

        {content.showSync && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="대기 중인 작업 동기화"
            style={styles.syncButton}
            onPress={handleSync}
            disabled={isSyncing}
          >
            {isSyncing ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.syncButtonText}>동기화</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    paddingBottom: 10,
    paddingHorizontal: 16,
  },
  contentWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    fontSize: 20,
    marginRight: 10,
  },
  textContainer: {
    flex: 1,
  },
  message: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  subMessage: {
    color: '#F8FAFC',
    fontSize: 12,
    marginTop: 2,
  },
  syncButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    paddingHorizontal: 14,
    minHeight: 36,
    justifyContent: 'center',
    borderRadius: 18,
  },
  syncButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});

export default OfflineBanner;
