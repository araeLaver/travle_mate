/**
 * User Detail Profile Screen
 * Theme-aware, WCAG AA compliant profile view with trust badges and state handling
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  RefreshControl,
} from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../navigation/AppNavigator';
import { apiClient } from '../services/apiClient';
import { useTheme } from '../contexts/ThemeContext';
import { getTrustStyle } from '../theme';
import { Button, Badge, StateView } from '../components/ui';
import { ProfileSkeleton, StatsSkeleton } from '../components/SkeletonLoader';

type UserProfileScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'UserProfile'
>;

type UserProfileScreenRouteProp = RouteProp<RootStackParamList, 'UserProfile'>;

interface Props {
  navigation: UserProfileScreenNavigationProp;
  route: UserProfileScreenRouteProp;
}

interface UserDetail {
  id: number;
  nickname: string;
  email?: string;
  profileImageUrl?: string;
  bio?: string;
  travelStyle?: string;
  languages?: string[];
  isVerified: boolean;
  trustLevel: string;
  trustScore: number;
  totalTrips: number;
  averageRating: number;
  totalReviews: number;
  compatibilityScore?: number;
  createdAt: string;
  recentReviews: Review[];
}

interface Review {
  id: number;
  reviewerNickname: string;
  rating: number;
  comment: string;
  createdAt: string;
}

const UserProfileScreen: React.FC<Props> = ({ navigation, route }) => {
  const { userId } = route.params;
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [user, setUser] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendingRequest, setSendingRequest] = useState(false);
  const [requestSent, setRequestSent] = useState(false);

  const loadUser = useCallback(
    async (isRefresh = false) => {
      if (!isRefresh) {
        setLoading(true);
      }
      setError(null);
      try {
        const data = await apiClient.get<UserDetail>(`/users/${userId}/profile`);
        setUser(data);
      } catch (err) {
        console.log('Failed to load user profile:', err);
        setError('네트워크 연결을 확인한 뒤 다시 시도해 주세요.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadUser(true);
  }, [loadUser]);

  const handleSendMatchRequest = useCallback(async () => {
    if (sendingRequest || requestSent) return;

    setSendingRequest(true);
    try {
      await apiClient.post('/matching/request', { targetUserId: userId });
      setRequestSent(true);
      Alert.alert('완료', '동행 요청을 보냈습니다.');
    } catch {
      Alert.alert('오류', '동행 요청 전송에 실패했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSendingRequest(false);
    }
  }, [sendingRequest, requestSent, userId]);

  const handleReport = useCallback(() => {
    Alert.alert('신고하기', '이 사용자를 신고하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      {
        text: '신고',
        style: 'destructive',
        onPress: async () => {
          try {
            await apiClient.post('/reports', {
              targetType: 'USER',
              targetId: userId,
              reason: 'USER_REPORT',
            });
            Alert.alert('완료', '신고가 접수되었습니다.');
          } catch {
            Alert.alert('오류', '신고 접수에 실패했습니다.');
          }
        },
      },
    ]);
  }, [userId]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const renderStars = (rating: number) => {
    const filled = Math.round(rating);
    return (
      <View
        style={styles.starsRow}
        accessible
        accessibilityLabel={`평점 5점 만점에 ${rating.toFixed(1)}점`}
      >
        {Array.from({ length: 5 }, (_, i) => (
          <Text
            key={i}
            style={[
              styles.starChar,
              { color: i < filled ? colors.starFilled : colors.starEmpty },
            ]}
          >
            {i < filled ? '★' : '☆'}
          </Text>
        ))}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ProfileSkeleton />
        <StatsSkeleton />
      </View>
    );
  }

  if (error) {
    return (
      <View
        style={[
          styles.stateContainer,
          { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <StateView
          icon="⚠️"
          title="프로필을 불러올 수 없습니다"
          description={error}
          actionLabel="다시 시도"
          onAction={() => loadUser(false)}
          secondaryActionLabel="이전으로"
          onSecondaryAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  if (!user) {
    return (
      <View
        style={[
          styles.stateContainer,
          { backgroundColor: colors.background, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <StateView
          icon="👤"
          title="프로필을 찾을 수 없습니다"
          description="존재하지 않거나 비공개로 전환된 사용자입니다."
          actionLabel="이전으로 돌아가기"
          onAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  const trustStyle = getTrustStyle(user.trustLevel, isDark);
  const clampedCompat =
    user.compatibilityScore != null
      ? Math.max(0, Math.min(100, Math.round(user.compatibilityScore)))
      : null;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
      showsVerticalScrollIndicator={false}
    >
      {/* Profile Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        {user.profileImageUrl ? (
          <Image
            source={{ uri: user.profileImageUrl }}
            style={[styles.profileImage, { borderColor: colors.border }]}
          />
        ) : (
          <View
            style={[
              styles.profileImagePlaceholder,
              { backgroundColor: colors.primary },
            ]}
          >
            <Text style={[styles.profileInitial, { color: colors.onPrimary }]}>
              {user.nickname?.[0]?.toUpperCase() || 'U'}
            </Text>
          </View>
        )}

        <View style={styles.nameSection}>
          <Text style={[styles.nickname, { color: colors.textPrimary }]}>
            {user.nickname}
          </Text>

          <View style={styles.badgesRow}>
            <Badge
              label={`신뢰 등급 · ${trustStyle.label}`}
              backgroundColor={trustStyle.bg}
              textColor={trustStyle.text}
              size="md"
            />
            {user.isVerified ? (
              <Badge label="✓ 인증됨" tone="success" size="md" />
            ) : null}
          </View>
        </View>
      </View>

      {/* Bio */}
      {user.bio ? (
        <View style={styles.section}>
          <View
            style={[
              styles.bioCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
              shadows.sm,
            ]}
          >
            <Text style={[styles.bioText, { color: colors.textSecondary }]}>
              {user.bio}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Stats */}
      <View
        style={[
          styles.statsRow,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.md,
          },
          shadows.sm,
        ]}
      >
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {user.totalTrips}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]}>동행</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {user.averageRating > 0 ? user.averageRating.toFixed(1) : '-'}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]}>평점</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {user.totalReviews}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]}>리뷰</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: colors.divider }]} />
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.textPrimary }]}>
            {user.trustScore}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textMuted }]}>신뢰도</Text>
        </View>
      </View>

      {/* Compatibility */}
      {clampedCompat != null ? (
        <View
          style={[
            styles.compatSection,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.md,
            },
            shadows.sm,
          ]}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`여행 호환도 ${clampedCompat}퍼센트`}
          accessibilityValue={{ min: 0, max: 100, now: clampedCompat }}
        >
          <View style={styles.compatHeader}>
            <Text style={[styles.compatTitle, { color: colors.textSecondary }]}>
              여행 호환도
            </Text>
            <Text style={[styles.compatScore, { color: colors.primary }]}>
              {clampedCompat}%
            </Text>
          </View>
          <View
            style={[
              styles.compatBar,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.compatFill,
                {
                  width: `${clampedCompat}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
        </View>
      ) : null}

      {/* Info Tags */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
          여행자 정보
        </Text>

        {user.travelStyle ? (
          <View
            style={[
              styles.infoRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
            ]}
          >
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>
              여행 스타일
            </Text>
            <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
              {user.travelStyle}
            </Text>
          </View>
        ) : null}

        {user.languages && user.languages.length > 0 ? (
          <View
            style={[
              styles.infoRow,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.md,
              },
            ]}
          >
            <Text style={[styles.infoLabel, { color: colors.textMuted }]}>언어</Text>
            <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
              {user.languages.join(', ')}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.infoRow,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.md,
            },
          ]}
        >
          <Text style={[styles.infoLabel, { color: colors.textMuted }]}>가입일</Text>
          <Text style={[styles.infoValue, { color: colors.textPrimary }]}>
            {formatDate(user.createdAt)}
          </Text>
        </View>
      </View>

      {/* Reviews */}
      {user.recentReviews.length > 0 ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            최근 리뷰 ({user.recentReviews.length})
          </Text>
          {user.recentReviews.map((review) => (
            <View
              key={review.id}
              style={[
                styles.reviewCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.md,
                },
                shadows.sm,
              ]}
            >
              <View style={styles.reviewHeader}>
                <Text style={[styles.reviewerName, { color: colors.textPrimary }]}>
                  {review.reviewerNickname}
                </Text>
                {renderStars(review.rating)}
              </View>
              <Text style={[styles.reviewComment, { color: colors.textSecondary }]}>
                {review.comment}
              </Text>
              <Text style={[styles.reviewDate, { color: colors.textMuted }]}>
                {formatDate(review.createdAt)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Action Buttons */}
      <View style={styles.actionSection}>
        <Button
          title={requestSent ? '동행 요청 완료' : '동행 요청 보내기'}
          variant="primary"
          size="lg"
          fullWidth
          loading={sendingRequest}
          disabled={sendingRequest || requestSent}
          onPress={handleSendMatchRequest}
          accessibilityHint="이 사용자에게 여행 동행 요청을 보냅니다"
        />

        <Button
          title="신고하기"
          variant="ghost"
          size="md"
          fullWidth
          onPress={handleReport}
          textStyle={{ color: colors.errorText }}
          accessibilityLabel="사용자 신고하기"
          accessibilityHint="부적절한 활동이 있는 사용자를 신고합니다"
        />
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    paddingTop: 12,
  },
  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  header: {
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  profileImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1,
  },
  profileImagePlaceholder: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInitial: {
    fontSize: 36,
    fontWeight: '700',
  },
  nameSection: {
    alignItems: 'center',
    marginTop: 14,
  },
  nickname: {
    fontSize: 22,
    fontWeight: '700',
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
  },
  bioCard: {
    padding: 16,
    borderWidth: 1,
  },
  bioText: {
    fontSize: 15,
    lineHeight: 22,
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    paddingVertical: 16,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    marginHorizontal: 4,
  },
  compatSection: {
    marginHorizontal: 20,
    marginTop: 12,
    padding: 16,
    borderWidth: 1,
  },
  compatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  compatTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  compatScore: {
    fontSize: 18,
    fontWeight: '800',
  },
  compatBar: {
    height: 10,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  compatFill: {
    height: '100%',
    borderRadius: 999,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    marginBottom: 8,
    gap: 12,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  reviewCard: {
    padding: 16,
    borderWidth: 1,
    marginBottom: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  reviewerName: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 2,
  },
  starChar: {
    fontSize: 14,
  },
  reviewComment: {
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  reviewDate: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 8,
  },
  actionSection: {
    paddingHorizontal: 20,
    marginTop: 24,
    gap: 10,
  },
});

export default UserProfileScreen;
