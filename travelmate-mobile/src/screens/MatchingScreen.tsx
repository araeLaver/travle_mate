/**
 * Matching Request Management Screen
 * High-contrast status badges, accessible tabs, loading buttons, and unified error/empty states
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Alert,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { apiClient } from '../services/apiClient';
import { useTheme } from '../contexts/ThemeContext';
import { Badge, BadgeTone, Button, StateView } from '../components/ui';
import { ListSkeleton } from '../components/SkeletonLoader';

type MatchingScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'Matching'
>;

interface Props {
  navigation: MatchingScreenNavigationProp;
}

type MatchStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED';
type TabType = 'received' | 'sent' | 'active';
type ActionKind = 'accept' | 'reject' | 'cancel' | 'complete';

interface MatchRequest {
  id: number;
  status: MatchStatus;
  otherUser: {
    id: number;
    nickname: string;
    profileImageUrl?: string;
    isVerified: boolean;
    averageRating: number;
  };
  message?: string;
  createdAt: string;
  reviewWritten?: boolean;
}

const STATUS_BADGE_MAP: Record<MatchStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: '대기중', tone: 'warning' },
  ACCEPTED: { label: '수락됨', tone: 'success' },
  REJECTED: { label: '거절됨', tone: 'error' },
  COMPLETED: { label: '완료', tone: 'info' },
  CANCELLED: { label: '취소됨', tone: 'neutral' },
};

const TABS: { key: TabType; label: string }[] = [
  { key: 'received', label: '받은 요청' },
  { key: 'sent', label: '보낸 요청' },
  { key: 'active', label: '진행중' },
];

const MatchingScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<TabType>('received');
  const [matches, setMatches] = useState<MatchRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processingAction, setProcessingAction] = useState<{
    matchId: number;
    action: ActionKind;
  } | null>(null);

  const loadMatches = useCallback(async () => {
    try {
      setError(null);
      const data = await apiClient.get<MatchRequest[]>(`/matching?type=${tab}`);
      setMatches(data);
    } catch (err) {
      console.log('Failed to load matches:', err);
      setError('매칭 목록을 불러오지 못했습니다. 네트워크 상태를 확인해주세요.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    setLoading(true);
    loadMatches();
  }, [loadMatches]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadMatches();
    setRefreshing(false);
  }, [loadMatches]);

  const runAction = async (
    matchId: number,
    action: ActionKind,
    endpoint: string,
    successMessage?: string
  ) => {
    setProcessingAction({ matchId, action });
    try {
      await apiClient.post(endpoint);
      if (successMessage) {
        Alert.alert('완료', successMessage);
      }
      await loadMatches();
    } catch {
      Alert.alert('오류', '요청 처리에 실패했습니다.');
    } finally {
      setProcessingAction(null);
    }
  };

  const handleAccept = (matchId: number) => {
    runAction(matchId, 'accept', `/matching/${matchId}/accept`, '매칭 요청을 수락했습니다.');
  };

  const handleReject = (matchId: number) => {
    Alert.alert('거절', '이 매칭 요청을 거절하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '거절',
        style: 'destructive',
        onPress: () => runAction(matchId, 'reject', `/matching/${matchId}/reject`),
      },
    ]);
  };

  const handleComplete = (matchId: number) => {
    runAction(matchId, 'complete', `/matching/${matchId}/complete`, '동행이 완료 처리되었습니다.');
  };

  const handleCancel = (matchId: number) => {
    Alert.alert('취소', '매칭 요청을 취소하시겠습니까?', [
      { text: '아니오', style: 'cancel' },
      {
        text: '취소하기',
        style: 'destructive',
        onPress: () => runAction(matchId, 'cancel', `/matching/${matchId}/cancel`),
      },
    ]);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return '오늘';
    if (diffDays === 1) return '어제';
    if (diffDays < 7) return `${diffDays}일 전`;
    return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
  };

  const renderMatchCard = ({ item }: { item: MatchRequest }) => {
    const statusInfo = STATUS_BADGE_MAP[item.status] || {
      label: item.status,
      tone: 'neutral' as BadgeTone,
    };

    const isCardProcessing = processingAction?.matchId === item.id;
    const isActionLoading = (action: ActionKind) =>
      isCardProcessing && processingAction?.action === action;

    const showReceivedPending = tab === 'received' && item.status === 'PENDING';
    const showSentPending = tab === 'sent' && item.status === 'PENDING';
    const showActiveAccepted = tab === 'active' && item.status === 'ACCEPTED';
    const showActiveReview =
      tab === 'active' && item.status === 'COMPLETED' && !item.reviewWritten;
    const hasActions =
      showReceivedPending || showSentPending || showActiveAccepted || showActiveReview;

    return (
      <View
        style={[
          styles.matchCard,
          shadows.sm,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
          },
        ]}
      >
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${item.otherUser.nickname} 프로필 보기, 상태 ${statusInfo.label}`}
          activeOpacity={0.75}
          onPress={() =>
            navigation.navigate('UserProfile', { userId: item.otherUser.id })
          }
        >
          <View style={styles.cardTop}>
            {item.otherUser.profileImageUrl ? (
              <Image
                source={{ uri: item.otherUser.profileImageUrl }}
                style={styles.avatar}
              />
            ) : (
              <View
                style={[
                  styles.avatarPlaceholder,
                  { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
                ]}
              >
                <Text style={[styles.avatarInitial, { color: colors.primary }]}>
                  {item.otherUser.nickname?.[0]?.toUpperCase() || 'U'}
                </Text>
              </View>
            )}

            <View style={styles.cardInfo}>
              <View style={styles.nameRow}>
                <Text style={[styles.nickname, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.otherUser.nickname}
                </Text>
                {item.otherUser.isVerified && (
                  <Badge label="✓ 인증" tone="info" size="sm" />
                )}
              </View>
              {item.otherUser.averageRating > 0 && (
                <Text style={[styles.ratingText, { color: colors.warningText }]}>
                  ★ {item.otherUser.averageRating.toFixed(1)}
                </Text>
              )}
            </View>

            <View style={styles.statusSection}>
              <Badge label={statusInfo.label} tone={statusInfo.tone} size="sm" />
              <Text style={[styles.dateText, { color: colors.textMuted }]}>
                {formatDate(item.createdAt)}
              </Text>
            </View>
          </View>

          {item.message ? (
            <View
              style={[
                styles.messageBox,
                { backgroundColor: colors.surfaceMuted, borderRadius: radii.sm },
              ]}
            >
              <Text style={[styles.message, { color: colors.textSecondary }]} numberOfLines={2}>
                {item.message}
              </Text>
            </View>
          ) : null}
        </TouchableOpacity>

        {/* Action Buttons */}
        {hasActions && (
          <View style={styles.actionRow}>
            {showReceivedPending && (
              <>
                <Button
                  title="수락"
                  variant="primary"
                  size="sm"
                  loading={isActionLoading('accept')}
                  disabled={isCardProcessing}
                  onPress={() => handleAccept(item.id)}
                  style={styles.flexButton}
                />
                <Button
                  title="거절"
                  variant="danger"
                  size="sm"
                  loading={isActionLoading('reject')}
                  disabled={isCardProcessing}
                  onPress={() => handleReject(item.id)}
                  style={styles.flexButton}
                />
              </>
            )}

            {showSentPending && (
              <Button
                title="요청 취소"
                variant="outline"
                size="sm"
                loading={isActionLoading('cancel')}
                disabled={isCardProcessing}
                onPress={() => handleCancel(item.id)}
                fullWidth
              />
            )}

            {showActiveAccepted && (
              <Button
                title="동행 완료"
                variant="outline"
                size="sm"
                loading={isActionLoading('complete')}
                disabled={isCardProcessing}
                onPress={() => handleComplete(item.id)}
                fullWidth
                style={{
                  backgroundColor: colors.successBg,
                  borderColor: colors.success,
                }}
                textStyle={{ color: colors.successText }}
              />
            )}

            {showActiveReview && (
              <Button
                title="리뷰 쓰기"
                variant="primary"
                size="sm"
                icon="✍️"
                onPress={() =>
                  navigation.navigate('Review', {
                    matchId: item.id,
                    targetUserNickname: item.otherUser.nickname,
                  })
                }
                fullWidth
              />
            )}
          </View>
        )}
      </View>
    );
  };

  const renderEmptyOrError = () => {
    if (error) {
      return (
        <StateView
          icon="⚠️"
          title="매칭 정보를 불러오지 못했어요"
          description={error}
          actionLabel="다시 시도"
          onAction={() => {
            setLoading(true);
            loadMatches();
          }}
          style={styles.stateView}
        />
      );
    }

    const emptyCopy: Record<TabType, { icon: string; title: string; description: string }> = {
      received: {
        icon: '📬',
        title: '받은 매칭 요청이 없어요',
        description: '마음에 드는 동행자를 먼저 찾아 매칭을 신청해보세요.',
      },
      sent: {
        icon: '✈️',
        title: '보낸 매칭 요청이 없어요',
        description: '여행 스타일이 잘 맞는 동행자에게 첫 인사를 보내보세요.',
      },
      active: {
        icon: '🤝',
        title: '진행 중인 동행이 없어요',
        description: '새로운 동행자를 찾아 함께 여행 계획을 세워보세요.',
      },
    };

    const current = emptyCopy[tab];

    return (
      <StateView
        icon={current.icon}
        title={current.title}
        description={current.description}
        actionLabel="동행자 찾으러 가기"
        onAction={() => navigation.navigate('UserSearch')}
        style={styles.stateView}
      />
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Accessible High-Contrast Tabs */}
      <View
        accessibilityRole="tablist"
        style={[
          styles.tabBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        {TABS.map(({ key, label }) => {
          const selected = tab === key;
          return (
            <TouchableOpacity
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={label}
              activeOpacity={0.8}
              style={[
                styles.tabItem,
                {
                  borderBottomColor: selected ? colors.tabActive : 'transparent',
                  backgroundColor: selected ? colors.tabActiveBg : 'transparent',
                },
              ]}
              onPress={() => setTab(key)}
            >
              <Text
                style={[
                  styles.tabText,
                  {
                    color: selected ? colors.tabActive : colors.textMuted,
                    fontWeight: selected ? '700' : '600',
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <ListSkeleton count={5} />
      ) : (
        <FlatList
          data={error ? [] : matches}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderMatchCard}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 24) },
            (error || matches.length === 0) && styles.emptyListContent,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={renderEmptyOrError}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabItem: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    alignItems: 'center',
    borderBottomWidth: 3,
    paddingHorizontal: 8,
  },
  tabText: {
    fontSize: 15,
  },
  listContent: {
    padding: 16,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  stateView: {
    marginVertical: 12,
  },
  matchCard: {
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: '800',
  },
  cardInfo: {
    flex: 1,
    marginLeft: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  nickname: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  statusSection: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
  },
  messageBox: {
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  actionRow: {
    flexDirection: 'row',
    marginTop: 14,
    gap: 10,
  },
  flexButton: {
    flex: 1,
  },
});

export default MatchingScreen;
