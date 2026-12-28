/**
 * Location Detail Screen for TravelMate Mobile
 * Theme-aware, high-contrast badges & metric grid, safe error/permission recovery,
 * and prominent safe-area bottom CTA
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  Linking,
  Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import { RootStackParamList } from '../navigation/AppNavigator';
import { nftService, CollectibleLocation } from '../services/nftService';
import { useTheme } from '../contexts/ThemeContext';
import { useOffline } from '../contexts/OfflineContext';
import { getRarityStyle } from '../theme';
import { Badge, Button, StateView } from '../components/ui';
import { LocationDetailSkeleton } from '../components/SkeletonLoader';
import CachedDataBanner from '../components/CachedDataBanner';
import { fetchWithCacheFallback, loadSpot, saveSpot } from '../services/courseCache';

type LocationDetailScreenRouteProp = RouteProp<RootStackParamList, 'LocationDetail'>;
type LocationDetailScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'LocationDetail'
>;

interface Props {
  route: LocationDetailScreenRouteProp;
  navigation: LocationDetailScreenNavigationProp;
}

const LocationDetailScreen: React.FC<Props> = ({ route, navigation }) => {
  const { locationId } = route.params;
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [location, setLocation] = useState<CollectibleLocation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isCollecting, setIsCollecting] = useState(false);
  const [isCheckingLocation, setIsCheckingLocation] = useState(false);
  const [locationPermissionDenied, setLocationPermissionDenied] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isCollected, setIsCollected] = useState(false);
  const [cachedSavedAt, setCachedSavedAt] = useState<number | null>(null);
  const [isShowingCache, setIsShowingCache] = useState(false);
  const { isOnline } = useOffline();
  const isOnlineRef = useRef(isOnline);
  isOnlineRef.current = isOnline;

  const calculateDistance = useCallback(
    (lat1: number, lon1: number, lat2: number, lon2: number): number => {
      const R = 6371;
      const dLat = ((lat2 - lat1) * Math.PI) / 180;
      const dLon = ((lon2 - lon1) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
          Math.cos((lat2 * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    },
    []
  );

  const checkUserProximity = useCallback(
    async (targetLocation: CollectibleLocation) => {
      setIsCheckingLocation(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLocationPermissionDenied(true);
          setUserLocation(null);
          setDistance(null);
          return;
        }
        setLocationPermissionDenied(false);
        const currentLocation = await Location.getCurrentPositionAsync({});
        const { latitude, longitude } = currentLocation.coords;
        setUserLocation({ latitude, longitude });

        const dist = calculateDistance(
          latitude,
          longitude,
          targetLocation.latitude,
          targetLocation.longitude
        );
        setDistance(dist);
      } catch {
        setUserLocation(null);
        setDistance(null);
      } finally {
        setIsCheckingLocation(false);
      }
    },
    [calculateDistance]
  );

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const result = await fetchWithCacheFallback({
        fetcher: () => nftService.getLocationDetails(locationId),
        readCache: () => loadSpot(locationId),
        writeCache: (data) => saveSpot(data),
        isOnline: isOnlineRef.current,
        onFreshData: (fresh) => {
          setLocation(fresh);
          setIsShowingCache(false);
          setCachedSavedAt(null);
        },
      });
      setLocation(result.data);
      setIsShowingCache(result.fromCache);
      setCachedSavedAt(result.savedAt);
      await checkUserProximity(result.data);
    } catch (error: any) {
      setLoadError(error?.message || '장소 정보를 불러오는데 실패했습니다. 네트워크 상태를 확인해주세요.');
    } finally {
      setIsLoading(false);
    }
  }, [locationId, checkUserProximity]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCollect = async () => {
    if (!location || !userLocation) return;

    setIsCollecting(true);
    try {
      const response = await nftService.collectNft({
        locationId: location.id,
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
      });

      if (response.success) {
        setIsCollected(true);
        Alert.alert(
          '수집 성공!',
          `${location.name}을(를) 수집했습니다!\n+${response.pointsEarned || location.pointReward} 포인트`
        );
      } else {
        Alert.alert('수집 실패', response.message);
      }
    } catch (error: any) {
      Alert.alert('오류', error?.message || '수집에 실패했습니다.');
    } finally {
      setIsCollecting(false);
    }
  };

  const handleOpenMaps = () => {
    if (!location) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
    Linking.openURL(url);
  };

  const handleShare = async () => {
    if (!location) return;
    try {
      await Share.share({
        title: location.name,
        message: `Fryndo에서 ${location.name}을(를) 확인해보세요! 🗺️\n${location.description}`,
      });
    } catch {
      // Ignore user-cancelled share
    }
  };

  if (isLoading) {
    return <LocationDetailSkeleton />;
  }

  if (loadError || !location) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: colors.background,
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        <StateView
          icon="⚠️"
          title="장소 정보를 불러오지 못했어요"
          description={loadError || '요청하신 장소를 찾을 수 없습니다.'}
          actionLabel="다시 시도"
          onAction={fetchData}
          secondaryActionLabel="돌아가기"
          onSecondaryAction={() => navigation.goBack()}
          style={styles.fullWidthState}
        />
      </View>
    );
  }

  const rarityStyle = getRarityStyle(location.rarity, isDark);
  const distanceMeters = distance !== null ? Math.round(distance * 1000) : null;
  const isWithinRange = distanceMeters !== null && distanceMeters <= location.collectRadius;
  const remainingMeters =
    distanceMeters !== null ? Math.max(0, distanceMeters - location.collectRadius) : null;
  const formattedDistance =
    distance === null
      ? '확인 필요'
      : distance < 1
      ? `${distanceMeters}m`
      : `${distance.toFixed(1)}km`;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Image */}
        <View style={styles.heroWrap}>
          {location.imageUrl ? (
            <Image source={{ uri: location.imageUrl }} style={styles.heroImage} />
          ) : (
            <View
              style={[
                styles.heroImage,
                styles.heroImagePlaceholder,
                { backgroundColor: colors.surfaceMuted },
              ]}
            >
              <Text style={[styles.placeholderText, { color: colors.textMuted }]}>
                {location.name[0]}
              </Text>
            </View>
          )}
          <View style={styles.heroBadge}>
            <Badge
              label={nftService.getRarityLabel(location.rarity)}
              backgroundColor={rarityStyle.bg}
              textColor={rarityStyle.text}
              size="md"
            />
          </View>
        </View>

        {/* Main Content */}
        <View style={styles.content}>
          {isShowingCache && (
            <CachedDataBanner
              savedAt={cachedSavedAt}
              onRetry={isOnline ? fetchData : undefined}
              style={styles.cachedBanner}
            />
          )}
          {/* Title & Meta */}
          <Text style={[styles.title, { color: colors.textPrimary }]}>{location.name}</Text>

          <View style={styles.metaRow}>
            <Badge
              label={`📍 ${location.region}, ${location.country}`}
              tone="neutral"
              size="md"
            />
            <Badge
              label={`🏷️ ${location.category}`}
              tone="primary"
              size="md"
            />
          </View>

          {/* Metrics Card Grid */}
          <View style={styles.metricsGrid}>
            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.lg,
                },
                !isDark && shadows.sm,
              ]}
            >
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>현재 거리</Text>
              <Text
                style={[
                  styles.metricValue,
                  {
                    color: isWithinRange
                      ? colors.successText
                      : distance === null
                      ? colors.textMuted
                      : colors.textPrimary,
                  },
                ]}
                numberOfLines={1}
              >
                {formattedDistance}
              </Text>
            </View>

            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.lg,
                },
                !isDark && shadows.sm,
              ]}
            >
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>수집 반경</Text>
              <Text style={[styles.metricValue, { color: colors.textPrimary }]} numberOfLines={1}>
                {location.collectRadius}m
              </Text>
            </View>

            <View
              style={[
                styles.metricCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radii.lg,
                },
                !isDark && shadows.sm,
              ]}
            >
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>보상 포인트</Text>
              <Text style={[styles.metricValue, { color: colors.primary }]} numberOfLines={1}>
                +{location.pointReward}P
              </Text>
            </View>
          </View>

          {/* Description Card */}
          <View
            style={[
              styles.descriptionCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radii.lg,
              },
            ]}
          >
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>장소 소개</Text>
            <Text style={[styles.description, { color: colors.textPrimary }]}>
              {location.description}
            </Text>
          </View>

          {/* Secondary Utility Actions */}
          <View style={styles.secondaryActions}>
            <Button
              title="지도에서 보기"
              icon="🗺️"
              onPress={handleOpenMaps}
              variant="outline"
              size="md"
              style={styles.halfButton}
              accessibilityLabel={`${location.name} 외부 지도 앱에서 보기`}
            />
            <Button
              title="공유하기"
              icon="📤"
              onPress={handleShare}
              variant="outline"
              size="md"
              style={styles.halfButton}
              accessibilityLabel={`${location.name} 공유하기`}
            />
          </View>

          {/* Proximity / Permission Status Card */}
          {isCollected ? (
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.successBg,
                  borderRadius: radii.lg,
                },
              ]}
            >
              <Text style={[styles.statusTitle, { color: colors.successText }]}>
                ✅ 이미 수집한 장소입니다
              </Text>
              <Text style={[styles.statusDescription, { color: colors.successText }]}>
                내 컬렉션에서 수집한 NFT를 확인할 수 있어요.
              </Text>
            </View>
          ) : locationPermissionDenied || !userLocation ? (
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.warningBg,
                  borderRadius: radii.lg,
                },
              ]}
            >
              <Text style={[styles.statusTitle, { color: colors.warningText }]}>
                📍 위치 권한이 필요합니다
              </Text>
              <Text style={[styles.statusDescription, { color: colors.warningText }]}>
                현재 거리를 확인하고 NFT를 수집하려면 설정에서 위치 권한을 허용해주세요.
              </Text>
              <View style={styles.permissionActions}>
                <Button
                  title="위치 설정 열기"
                  onPress={() => Linking.openSettings()}
                  variant="primary"
                  size="sm"
                  style={styles.halfButton}
                />
                <Button
                  title="다시 확인"
                  onPress={() => checkUserProximity(location)}
                  variant="outline"
                  size="sm"
                  loading={isCheckingLocation}
                  style={styles.halfButton}
                />
              </View>
            </View>
          ) : !isWithinRange ? (
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.warningBg,
                  borderRadius: radii.lg,
                },
              ]}
            >
              <Text style={[styles.statusTitle, { color: colors.warningText }]}>
                수집 범위 밖입니다
              </Text>
              <Text style={[styles.statusDescription, { color: colors.warningText }]}>
                {remainingMeters !== null
                  ? `${remainingMeters.toLocaleString()}m 더 가까이 이동하면 NFT를 수집할 수 있어요.`
                  : '장소 근처로 이동한 뒤 다시 확인해주세요.'}
              </Text>
            </View>
          ) : (
            <View
              style={[
                styles.statusCard,
                {
                  backgroundColor: colors.successBg,
                  borderRadius: radii.lg,
                },
              ]}
            >
              <Text style={[styles.statusTitle, { color: colors.successText }]}>
                🎉 수집 가능 범위 안에 도착했어요!
              </Text>
              <Text style={[styles.statusDescription, { color: colors.successText }]}>
                아래 버튼을 눌러 지금 바로 +{location.pointReward}P와 NFT를 획득하세요.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Fixed Bottom Primary CTA Bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, 16) + 4,
          },
          shadows.md,
        ]}
      >
        {isCollected ? (
          <Button
            title="수집 완료"
            icon="✅"
            onPress={() => {}}
            variant="secondary"
            size="lg"
            fullWidth
            disabled
            accessibilityLabel="이미 수집 완료된 장소"
          />
        ) : locationPermissionDenied || !userLocation ? (
          <Button
            title="위치 설정 열기"
            icon="📍"
            onPress={() => Linking.openSettings()}
            variant="primary"
            size="lg"
            fullWidth
            accessibilityLabel="설정에서 위치 권한 열기"
          />
        ) : !isWithinRange ? (
          <View style={styles.bottomDualRow}>
            <Button
              title="거리 새로고침"
              onPress={() => checkUserProximity(location)}
              variant="outline"
              size="lg"
              loading={isCheckingLocation}
              style={styles.halfButton}
              accessibilityLabel="현재 위치 거리 새로고침"
            />
            <Button
              title="NFT 수집하기"
              onPress={handleCollect}
              variant="primary"
              size="lg"
              disabled
              style={styles.halfButton}
              accessibilityLabel="수집 범위 밖이어서 비활성화된 NFT 수집 버튼"
            />
          </View>
        ) : (
          <Button
            title={`NFT 수집하기 (+${location.pointReward}P)`}
            onPress={handleCollect}
            variant="primary"
            size="lg"
            fullWidth
            loading={isCollecting}
            accessibilityLabel={`${location.name} NFT 수집하기, 보상 ${location.pointReward}포인트`}
          />
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  fullWidthState: {
    width: '100%',
  },
  cachedBanner: {
    marginBottom: -4,
  },
  heroWrap: {
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: 240,
  },
  heroImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 64,
    fontWeight: '700',
  },
  heroBadge: {
    position: 'absolute',
    bottom: 14,
    left: 20,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    gap: 16,
  },
  title: {
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.3,
    lineHeight: 32,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  metricCard: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    gap: 4,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 17,
    fontWeight: '800',
  },
  descriptionCard: {
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 10,
  },
  halfButton: {
    flex: 1,
  },
  statusCard: {
    padding: 16,
    gap: 6,
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusDescription: {
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
  },
  permissionActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  bottomBar: {
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  bottomDualRow: {
    flexDirection: 'row',
    gap: 10,
  },
});

export default LocationDetailScreen;
