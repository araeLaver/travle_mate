/**
 * Notifications Screen for TravelMate Mobile
 * Uses native stack header (no duplicate header), high-contrast read/unread states,
 * direct delete action, and unified StateView error/empty states
 */

import React, { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useTheme } from '../contexts/ThemeContext';
import { StateView, Badge } from '../components/ui';
import { ListSkeleton } from '../components/SkeletonLoader';
import {
  notificationService,
  PushNotification,
} from '../services/notificationService';

type NotificationsScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Notifications'
>;

interface Props {
  navigation: NotificationsScreenNavigationProp;
}

const NotificationsScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useTheme();
  const { colors, radii, layout, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [notifications, setNotifications] = useState<PushNotification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const loadNotifications = useCallback(
    async (pageNum: number = 0, append: boolean = false) => {
      if (append) {
        setIsLoadingMore(true);
      } else {
        setError(null);
      }

      try {
        const response = await notificationService.getNotifications(pageNum);

        if (append) {
          setNotifications((prev) => [...prev, ...response.content]);
        } else {
          setNotifications(response.content);
        }

        setError(null);
        setHasMore(pageNum < response.totalPages - 1);
        setPage(pageNum);
      } catch (err) {
        console.error('Failed to load notifications:', err);
        if (!append) {
          setError('알림 목록을 불러오지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.');
        }
      } finally {
        setIsLoading(false);
        setIsLoadingMore(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadNotifications(0, false);
    notificationService.clearBadge();
  }, [loadNotifications]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = useCallback(async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      Alert.alert('오류', '모든 알림을 읽음 처리하지 못했습니다.');
    }
  }, []);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight:
        unreadCount > 0
          ? () => (
              <TouchableOpacity
                onPress={handleMarkAllRead}
                style={styles.headerActionButton}
                hitSlop={layout.hitSlop}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={`읽지 않은 알림 ${unreadCount}개 모두 읽음 처리`}
              >
                <Text style={[styles.headerActionText, { color: colors.primary }]}>
                  모두 읽음
                </Text>
              </TouchableOpacity>
            )
          : () => null,
    });
  }, [navigation, unreadCount, handleMarkAllRead, colors.primary, layout.hitSlop]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadNotifications(0, false);
  }, [loadNotifications]);

  const loadMore = useCallback(() => {
    if (!isLoading && !isLoadingMore && hasMore && !error) {
      loadNotifications(page + 1, true);
    }
  }, [isLoading, isLoadingMore, hasMore, error, page, loadNotifications]);

  const handleNotificationPress = async (notification: PushNotification) => {
    if (!notification.isRead) {
      try {
        await notificationService.markAsRead(notification.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n))
        );
      } catch (err) {
        console.error('Failed to mark notification as read:', err);
      }
    }

    const { data } = notification;
    if (data?.groupId) {
      navigation.navigate('ChatRoom', {
        groupId: data.groupId as number,
        groupName: '그룹',
      });
    } else if (data?.locationId) {
      navigation.navigate('LocationDetail', {
        locationId: data.locationId as number,
      });
    }
  };

  const handleDelete = (notificationId: number) => {
    Alert.alert('알림 삭제', '이 알림을 삭제하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: async () => {
          try {
            await notificationService.deleteNotification(notificationId);
            setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
          } catch {
            Alert.alert('오류', '알림을 삭제하지 못했습니다.');
          }
        },
      },
    ]);
  };

  const formatTime = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return '방금 전';
    if (diffMins < 60) return `${diffMins}분 전`;
    if (diffHours < 24) return `${diffHours}시간 전`;
    if (diffDays < 7) return `${diffDays}일 전`;

    return date.toLocaleDateString('ko-KR', {
      month: 'short',
      day: 'numeric',
    });
  };

  const renderNotification = ({ item }: { item: PushNotification }) => {
    const icon = notificationService.getNotificationIcon(item.type);
    const isUnread = !item.isRead;

    return (
      <View
        style={[
          styles.notificationCard,
          {
            backgroundColor: isUnread ? colors.primarySoft : colors.surface,
            borderColor: isUnread ? colors.primaryBorder : colors.border,
            borderRadius: radii.md,
          },
          shadows.sm,
        ]}
      >
        {isUnread ? (
          <View
            style={[
              styles.unreadAccentBar,
              { backgroundColor: colors.primary },
            ]}
          />
        ) : null}

        <TouchableOpacity
          style={styles.notificationMain}
          onPress={() => handleNotificationPress(item)}
          onLongPress={() => handleDelete(item.id)}
          activeOpacity={0.75}
          accessibilityRole="button"
          accessibilityLabel={`${isUnread ? '읽지 않은 알림: ' : ''}${item.title}, ${item.body}, ${formatTime(item.createdAt)}`}
          accessibilityHint="탭하여 자세히 보거나 길게 눌러 삭제할 수 있습니다"
        >
          <View
            style={[
              styles.iconContainer,
              {
                backgroundColor: isUnread ? colors.surface : colors.surfaceMuted,
                borderColor: isUnread ? colors.primaryBorder : colors.border,
              },
            ]}
          >
            <Text style={styles.icon} accessibilityElementsHidden>
              {icon}
            </Text>
          </View>

          <View style={styles.contentContainer}>
            <View style={styles.titleRow}>
              <Text
                style={[
                  styles.title,
                  {
                    color: isUnread ? colors.textPrimary : colors.textSecondary,
                    fontWeight: isUnread ? '700' : '500',
                  },
                ]}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              {isUnread ? (
                <View
                  style={[styles.unreadDot, { backgroundColor: colors.primary }]}
                />
              ) : null}
            </View>

            <Text
              style={[
                styles.body,
                { color: isUnread ? colors.textPrimary : colors.textMuted },
              ]}
              numberOfLines={2}
            >
              {item.body}
            </Text>

            <Text style={[styles.time, { color: colors.textMuted }]}>
              {formatTime(item.createdAt)}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDelete(item.id)}
          hitSlop={layout.hitSlop}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={`${item.title} 알림 삭제`}
        >
          <Text style={[styles.deleteButtonText, { color: colors.textMuted }]}>
            ✕
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderListHeader = () => {
    if (notifications.length === 0) return null;
    return (
      <View style={styles.summaryBar}>
        <View style={styles.summaryLeft}>
          {unreadCount > 0 ? (
            <Badge label={`읽지 않음 ${unreadCount}건`} tone="primary" size="sm" />
          ) : (
            <Badge label="모두 확인함" tone="neutral" size="sm" />
          )}
        </View>
        <Text style={[styles.summaryHint, { color: colors.textMuted }]}>
          ✕ 버튼 또는 길게 눌러 삭제
        </Text>
      </View>
    );
  };

  const renderEmptyList = () => (
    <View style={styles.stateWrap}>
      <StateView
        icon="🔔"
        title="알림이 없습니다"
        description="새로운 동행 요청, 메시지, NFT 수집 소식이 있으면 이곳에서 알려드릴게요."
      />
    </View>
  );

  const renderFooter = () => {
    if (!isLoadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  };

  if (isLoading) {
    return <ListSkeleton count={6} />;
  }

  if (error && notifications.length === 0) {
    return (
      <View
        style={[
          styles.errorContainer,
          { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <StateView
          icon="⚠️"
          title="알림을 불러올 수 없습니다"
          description={error}
          actionLabel="다시 시도"
          onAction={() => {
            setIsLoading(true);
            loadNotifications(0, false);
          }}
        />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={notifications}
        renderItem={renderNotification}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={[
          styles.listContainer,
          { paddingBottom: Math.max(insets.bottom, 16) + 16 },
          notifications.length === 0 && styles.emptyListContent,
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyList}
        ListFooterComponent={renderFooter}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  headerActionButton: {
    minHeight: 44,
    paddingHorizontal: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerActionText: {
    fontSize: 15,
    fontWeight: '700',
  },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2,
  },
  summaryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  summaryHint: {
    fontSize: 12,
    fontWeight: '500',
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  stateWrap: {
    paddingVertical: 24,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: 1,
    marginBottom: 10,
    overflow: 'hidden',
  },
  unreadAccentBar: {
    width: 4,
  },
  notificationMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 4,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 20,
  },
  contentContainer: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  title: {
    fontSize: 15,
    flexShrink: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  time: {
    fontSize: 12,
    fontWeight: '500',
  },
  deleteButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
});

export default NotificationsScreen;
