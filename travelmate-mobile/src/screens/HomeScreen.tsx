/**
 * Home Screen for TravelMate Mobile
 * Theme-aware, WCAG AA contrast, responsive wrapping quick-actions, and clear recovery states
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import * as Location from 'expo-location';
import { RootStackParamList, MainTabParamList } from '../navigation/AppNavigator';
import { useAuth } from '../contexts/AuthContext';
import { useNotifications } from '../contexts/NotificationContext';
import { useTheme } from '../contexts/ThemeContext';
import { useOffline } from '../contexts/OfflineContext';
import { getRarityStyle } from '../theme';
import { nftService, NearbyLocation } from '../services/nftService';
import { Badge, StateView } from '../components/ui';
import { LocationCardSkeleton } from '../components/SkeletonLoader';
import CachedDataBanner from '../components/CachedDataBanner';
import {
  fetchWithCacheFallback,
  loadRecommendedCourses,
  saveRecommendedCourses,
} from '../services/courseCache';

type HomeScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface Props {
  navigation: HomeScreenNavigationProp;
}

interface QuickActionItem {
  key: string;
  label: string;
  subtitle: string;
  emoji: string;
  lightBg: string;
  darkBg: string;
  onPress: () => void;
}

const HomeScreen: React.FC<Props> = ({ navigation }) => {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [nearbyLocations, setNearbyLocations] = useState<NearbyLocation[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [locationPermission, setLocationPermission] = useState<'checking' | 'granted' | 'denied'>(
    'checking'
  );
  const [error, setError] = useState<string | null>(null);
  // Set when the list shows the last saved courses instead of fresh data.
  const [cachedSavedAt, setCachedSavedAt] = useState<number | null>(null);
  const [isShowingCache, setIsShowingCache] = useState(false);
  const { isOnline } = useOffline();
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const horizontalPadding = 20;
  const contentWidth = Math.max(width - horizontalPadding * 2, 280);
  const nearbyCardWidth = Math.min(Math.max(Math.round(contentWidth * 0.74), 228), 300);

  // Responsive 3+2 grid on standard phones, 2-column on very narrow screens (< 340px)
  const useTwoColOnly = contentWidth < 310;
  const gridGap = 10;
  const topRowCardWidth = useTwoColOnly
    ? Math.floor((contentWidth - gridGap) / 2)
    : Math.floor((contentWidth - gridGap * 2) / 3);
  const bottomRowCardWidth = Math.floor((contentWidth - gridGap) / 2);

  const fetchNearbyLocations = useCallback(async () => {
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationPermission('denied');
        setNearbyLocations([]);
        return;
      }
      setLocationPermission('granted');

      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;

      const result = await fetchWithCacheFallback({
        fetcher: () => nftService.getNearbyLocations(latitude, longitude, 10),
        readCache: loadRecommendedCourses,
        writeCache: (data) => saveRecommendedCourses(data),
        isOnline: isOnlineRef.current,
        onFreshData: (fresh) => {
          // Slow network finally answered after we showed the snapshot.
          setNearbyLocations(fresh);
          setIsShowingCache(false);
          setCachedSavedAt(null);
        },
      });
      setNearbyLocations(result.data);
      setIsShowingCache(result.fromCache);
      setCachedSavedAt(result.savedAt);
    } catch (err: any) {
      // GPS or network failed with no usable result: fall back to the last
      // saved courses before showing an error.
      const snapshot = await loadRecommendedCourses();
      if (snapshot && snapshot.data.length > 0) {
        setNearbyLocations(snapshot.data);
        setIsShowingCache(true);
        setCachedSavedAt(snapshot.savedAt);
      } else {
        setError(err?.message || '주변 장소 정보를 불러오지 못했습니다. 네트워크를 확인해주세요.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNearbyLocations();
  }, [fetchNearbyLocations]);

  // Back online while showing saved courses → refresh automatically.
  const wasOnlineRef = useRef(isOnline);
  useEffect(() => {
    if (!wasOnlineRef.current && isOnline && isShowingCache) {
      fetchNearbyLocations();
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline, isShowingCache, fetchNearbyLocations]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchNearbyLocations();
    setRefreshing(false);
  }, [fetchNearbyLocations]);

  const handleLocationPress = (locationId: number) => {
    navigation.navigate('LocationDetail', { locationId });
  };

  const quickActions: QuickActionItem[] = [
    {
      key: 'map',
      label: '지도 보기',
      subtitle: '주변 스팟 탐색',
      emoji: '🗺️',
      lightBg: '#DBEAFE',
      darkBg: '#1E3A8A',
      onPress: () => navigation.navigate('Map'),
    },
    {
      key: 'collection',
      label: '내 컬렉션',
      subtitle: '수집한 NFT',
      emoji: '🏆',
      lightBg: '#FEF3C7',
      darkBg: '#451A03',
      onPress: () => navigation.navigate('Collection'),
    },
    {
      key: 'search',
      label: '동행자 찾기',
      subtitle: '여행 친구 검색',
      emoji: '🔍',
      lightBg: '#E0E7FF',
      darkBg: '#312E81',
      onPress: () => navigation.navigate('UserSearch'),
    },
    {
      key: 'matching',
      label: '매칭 관리',
      subtitle: '동행 요청 확인',
      emoji: '🤝',
      lightBg: '#FCE7F3',
      darkBg: '#500724',
      onPress: () => navigation.navigate('Matching'),
    },
    {
      key: 'settings',
      label: '설정',
      subtitle: '테마 및 계정',
      emoji: '⚙️',
      lightBg: '#E2E8F0',
      darkBg: '#334155',
      onPress: () => navigation.navigate('Settings'),
    },
  ];

  const renderNearbyCard = (item: NearbyLocation) => {
    const { location, distance, isCollected } = item;
    const rarityStyle = getRarityStyle(location.rarity, isDark);
    const distanceLabel =
      distance < 1 ? `${Math.round(distance * 1000)}m` : `${distance.toFixed(1)}km`;

    return (
      <TouchableOpacity
        key={location.id}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`${location.name}, ${nftService.getRarityLabel(location.rarity)}, 거리 ${distanceLabel}, 보상 ${location.pointReward}포인트, ${isCollected ? '수집 완료' : '미수집'}`}
        style={[
          styles.nearbyCard,
          {
            width: nearbyCardWidth,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
          },
          !isDark && shadows.sm,
        ]}
        onPress={() => handleLocationPress(location.id)}
      >
        <View style={styles.cardImageWrap}>
          {location.imageUrl ? (
            <Image source={{ uri: location.imageUrl }} style={styles.cardImage} />
          ) : (
            <View
              style={[
                styles.cardImage,
                styles.cardImagePlaceholder,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Text style={[styles.placeholderText, { color: colors.textMuted }]}>
                {location.name[0]}
              </Text>
            </View>
          )}
          <View style={styles.cardBadgeOverlay}>
            <Badge
              label={nftService.getRarityLabel(location.rarity)}
              backgroundColor={rarityStyle.bg}
              textColor={rarityStyle.text}
              size="sm"
            />
          </View>
        </View>

        <View style={styles.cardContent}>
          <Text
            style={[styles.cardTitle, { color: colors.textPrimary }]}
            numberOfLines={1}
          >
            {location.name}
          </Text>

          <Text
            style={[styles.cardDescription, { color: colors.textMuted }]}
            numberOfLines={2}
          >
            {location.description}
          </Text>

          <View style={[styles.cardFooter, { borderTopColor: colors.divider }]}>
            <View style={styles.cardMetaRow}>
              <Text style={[styles.distanceText, { color: colors.primary }]}>
                📍 {distanceLabel}
              </Text>
              <Text style={[styles.rewardText, { color: colors.textSecondary }]}>
                +{location.pointReward}P
              </Text>
            </View>
            {isCollected ? (
              <Badge label="수집 완료" tone="success" size="sm" />
            ) : (
              <Badge label="수집 가능" tone="primary" size="sm" />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const nftCount = user?.totalNftsCollected || 0;
  const pointsCount = user?.totalPoints || 0;
  const notificationA11yLabel =
    unreadCount > 0 ? `알림, 읽지 않은 알림 ${unreadCount}개` : '알림, 읽지 않은 알림 없음';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 20 }}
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
      {/* Welcome Header */}
      <View
        style={[
          styles.welcomeSection,
          {
            backgroundColor: colors.primary,
            paddingTop: insets.top + 16,
          },
        ]}
      >
        <View style={styles.welcomeHeader}>
          <View style={styles.welcomeTextWrap}>
            <Text style={[styles.welcomeText, { color: colors.onPrimary }]}>
              안녕하세요, {user?.nickname || '여행자'}님!
            </Text>
            <Text style={[styles.welcomeSubtext, { color: colors.onPrimaryMuted }]}>
              오늘은 어떤 장소를 수집해볼까요?
            </Text>
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={notificationA11yLabel}
            activeOpacity={0.78}
            style={styles.notificationButton}
            onPress={() => navigation.navigate('Notifications')}
            hitSlop={theme.layout.hitSlop}
          >
            <Text style={styles.notificationIcon} accessibilityElementsHidden>
              🔔
            </Text>
            {unreadCount > 0 && (
              <View style={[styles.notificationBadge, { backgroundColor: colors.error }]}>
                <Text style={styles.notificationBadgeText}>
                  {unreadCount > 99 ? '99+' : unreadCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Interactive Stats Section */}
      <View style={styles.statsSection}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`수집 NFT ${nftCount}개, 컬렉션으로 이동`}
          activeOpacity={0.8}
          style={[
            styles.statCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
            },
            !isDark && shadows.md,
          ]}
          onPress={() => navigation.navigate('Collection')}
        >
          <Text style={[styles.statNumber, { color: colors.textPrimary }]}>
            {nftCount.toLocaleString()}
          </Text>
          <View style={styles.statLabelRow}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>수집 NFT</Text>
            <Text style={[styles.statArrow, { color: colors.primary }]}>›</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`포인트 ${pointsCount}점, 프로필로 이동`}
          activeOpacity={0.8}
          style={[
            styles.statCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
            },
            !isDark && shadows.md,
          ]}
          onPress={() => navigation.navigate('Profile')}
        >
          <Text style={[styles.statNumber, { color: colors.textPrimary }]}>
            {pointsCount.toLocaleString()}
          </Text>
          <View style={styles.statLabelRow}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>포인트</Text>
            <Text style={[styles.statArrow, { color: colors.primary }]}>›</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`주변 장소 ${nearbyLocations.length}곳, 지도로 이동`}
          activeOpacity={0.8}
          style={[
            styles.statCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
            },
            !isDark && shadows.md,
          ]}
          onPress={() => navigation.navigate('Map')}
        >
          <Text style={[styles.statNumber, { color: colors.primary }]}>
            {nearbyLocations.length}
          </Text>
          <View style={styles.statLabelRow}>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>주변 장소</Text>
            <Text style={[styles.statArrow, { color: colors.primary }]}>›</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Quick Actions — Responsive Wrapping Grid (3+2 or 2xN) */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>빠른 메뉴</Text>
        <View style={[styles.quickActionsGrid, { gap: gridGap }]}>
          {quickActions.map((action, index) => {
            const isBottomRow = !useTwoColOnly && index >= 3;
            const tileWidth = isBottomRow ? bottomRowCardWidth : topRowCardWidth;
            return (
              <TouchableOpacity
                key={action.key}
                accessibilityRole="button"
                accessibilityLabel={`${action.label}, ${action.subtitle}`}
                activeOpacity={0.8}
                style={[
                  styles.actionTile,
                  isBottomRow && styles.actionTileHorizontal,
                  {
                    width: tileWidth,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderRadius: radii.lg,
                  },
                  !isDark && shadows.sm,
                ]}
                onPress={action.onPress}
              >
                <View
                  style={[
                    styles.actionIcon,
                    { backgroundColor: isDark ? action.darkBg : action.lightBg },
                  ]}
                >
                  <Text style={styles.actionEmoji} accessibilityElementsHidden>
                    {action.emoji}
                  </Text>
                </View>
                <View style={isBottomRow ? styles.actionTextHorizontal : styles.actionTextCenter}>
                  <Text
                    style={[styles.actionLabel, { color: colors.textPrimary }]}
                    numberOfLines={1}
                  >
                    {action.label}
                  </Text>
                  <Text
                    style={[styles.actionSubtitle, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {action.subtitle}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Nearby Locations Section */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, styles.sectionTitleInline, { color: colors.textPrimary }]}>
            주변 수집 장소
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="주변 수집 장소 지도에서 전체 보기"
            onPress={() => navigation.navigate('Map')}
            style={styles.seeAllButton}
            hitSlop={theme.layout.hitSlop}
          >
            <Text style={[styles.seeAllText, { color: colors.primary }]}>전체 보기 ›</Text>
          </TouchableOpacity>
        </View>

        {locationPermission === 'denied' ? (
          <StateView
            icon="📍"
            title="위치 권한이 필요해요"
            description="주변의 NFT 수집 장소와 거리를 확인하려면 설정에서 위치 권한을 허용해주세요."
            actionLabel="설정에서 위치 허용"
            onAction={() => Linking.openSettings()}
            secondaryActionLabel="다시 확인"
            onSecondaryAction={() => {
              setIsLoading(true);
              fetchNearbyLocations();
            }}
            compact
          />
        ) : error ? (
          <StateView
            icon="⚠️"
            title="주변 장소를 불러오지 못했어요"
            description={error}
            actionLabel="다시 시도"
            onAction={() => {
              setIsLoading(true);
              fetchNearbyLocations();
            }}
            compact
          />
        ) : isLoading ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.nearbyList}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="주변 수집 장소를 불러오는 중"
            testID="nearby-skeleton"
          >
            {[1, 2, 3].map((i) => (
              <LocationCardSkeleton key={i} width={nearbyCardWidth} />
            ))}
          </ScrollView>
        ) : nearbyLocations.length === 0 ? (
          <StateView
            icon="🧭"
            title="주변에 수집 가능한 장소가 없어요"
            description="지도를 둘러보며 다른 지역의 특별한 여행 NFT 장소를 찾아보세요."
            actionLabel="지도에서 장소 찾기"
            onAction={() => navigation.navigate('Map')}
            compact
          />
        ) : (
          <>
            {isShowingCache && (
              <CachedDataBanner
                savedAt={cachedSavedAt}
                onRetry={isOnline ? onRefresh : undefined}
                style={styles.cachedBanner}
              />
            )}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.nearbyList}
            >
              {nearbyLocations.slice(0, 6).map(renderNearbyCard)}
            </ScrollView>
          </>
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  welcomeSection: {
    paddingHorizontal: 20,
    paddingBottom: 38,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  welcomeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  welcomeTextWrap: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 23,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  welcomeSubtext: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 5,
    lineHeight: 20,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationIcon: {
    fontSize: 21,
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  notificationBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  statsSection: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginTop: -24,
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    minHeight: 76,
    justifyContent: 'center',
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 4,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  statArrow: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 16,
  },
  section: {
    marginTop: 26,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 14,
  },
  sectionTitleInline: {
    marginBottom: 0,
  },
  seeAllButton: {
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '700',
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  actionTile: {
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 104,
  },
  actionTileHorizontal: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    paddingHorizontal: 14,
    minHeight: 74,
    gap: 12,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionEmoji: {
    fontSize: 21,
  },
  actionTextCenter: {
    alignItems: 'center',
    marginTop: 8,
    width: '100%',
  },
  actionTextHorizontal: {
    flex: 1,
  },
  actionLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  actionSubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  cachedBanner: {
    marginBottom: 12,
  },
  nearbyList: {
    paddingRight: 8,
    gap: 12,
  },
  nearbyCard: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardImageWrap: {
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: 132,
  },
  cardImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 34,
    fontWeight: '700',
  },
  cardBadgeOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
  },
  cardContent: {
    padding: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  cardDescription: {
    fontSize: 13,
    lineHeight: 19,
    minHeight: 38,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  distanceText: {
    fontSize: 13,
    fontWeight: '700',
  },
  rewardText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

export default HomeScreen;
