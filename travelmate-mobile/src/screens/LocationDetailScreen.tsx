/**
 * Location Detail Screen for TravelMate Mobile
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
  Platform,
  Share,
  TextInput,
} from 'react-native';
import { RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { nftService, CollectibleLocation, LocationReviewItem } from '../services/nftService';
import * as Location from 'expo-location';
import { getDeviceLocation } from '../lib/deviceLocation';
import { useTheme } from '../contexts/ThemeContext';
import { ThemePalette, fonts, type, spacing, radii, rarityColorFor } from '../theme';
import Icon from '../components/icons/Icon';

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
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { locationId } = route.params;
  const [location, setLocation] = useState<CollectibleLocation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCollecting, setIsCollecting] = useState(false);
  const [isRefreshingLocation, setIsRefreshingLocation] = useState(false);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
    accuracy?: number | null;
    speed?: number | null;
    altitude?: number | null;
    mocked?: boolean;
  } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [isCollected, setIsCollected] = useState(false);
  const [reviews, setReviews] = useState<LocationReviewItem[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const calculateDistance = useCallback(
    (lat1: number, lon1: number, lat2: number, lon2: number): number => {
      const R = 6371; // Earth's radius in km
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

  const refreshUserLocation = useCallback(
    async (target?: { latitude: number; longitude: number }) => {
      const targetCoords = target ?? location;
      setIsRefreshingLocation(true);
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          return;
        }
        const currentLocation = await getDeviceLocation();
        if (currentLocation) {
          const { latitude, longitude, accuracy, speed, altitude } = currentLocation.coords;
          setUserLocation({
            latitude,
            longitude,
            accuracy,
            speed,
            altitude,
            mocked: Boolean(currentLocation.mocked),
          });

          if (targetCoords) {
            const dist = calculateDistance(
              latitude,
              longitude,
              targetCoords.latitude,
              targetCoords.longitude
            );
            setDistance(dist);
          }
        }
      } finally {
        setIsRefreshingLocation(false);
      }
    },
    [calculateDistance, location]
  );

  useEffect(() => {
    const fetchData = async () => {
      try {
        const locationData = await nftService.getLocationDetails(locationId);
        setLocation(locationData);
        if (locationData.isCollected) {
          setIsCollected(true);
        }
        nftService
          .getLocationReviews(locationId)
          .then(setReviews)
          .catch(() => {});

        await refreshUserLocation({
          latitude: locationData.latitude,
          longitude: locationData.longitude,
        });
      } catch (error: any) {
        Alert.alert('오류', error.message || '장소 정보를 불러오는데 실패했습니다.');
        navigation.goBack();
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [locationId, navigation, calculateDistance]);

  const handleCollect = async () => {
    if (!location || !userLocation) return;

    setIsCollecting(true);
    try {
      const freshLocation = await getDeviceLocation().catch(() => null);
      const lat = freshLocation?.coords.latitude ?? userLocation.latitude;
      const lng = freshLocation?.coords.longitude ?? userLocation.longitude;
      const accuracy = freshLocation?.coords.accuracy ?? userLocation.accuracy;
      const speed = freshLocation?.coords.speed ?? userLocation.speed;
      const altitude = freshLocation?.coords.altitude ?? userLocation.altitude;
      const mocked = freshLocation ? Boolean(freshLocation.mocked) : Boolean(userLocation.mocked);

      const response = await nftService.collectNft({
        locationId: location.id,
        latitude: lat,
        longitude: lng,
        gpsAccuracy: typeof accuracy === 'number' ? accuracy : undefined,
        isMockLocation: mocked,
        speedMps: typeof speed === 'number' && speed >= 0 ? speed : undefined,
        altitude: typeof altitude === 'number' ? altitude : undefined,
        provider: Platform.OS === 'android' ? 'fused' : 'corelocation',
      });

      if (response.success) {
        setIsCollected(true);
        Alert.alert(
          '방문 인증 완료!',
          `${location.name} 배지를 획득했습니다!\n+${response.pointsEarned} 포인트가 적립되었어요. 아래에서 첫 방문 후기도 남겨보세요.`
        );
      } else {
        Alert.alert(
          '방문 인증 안내',
          `${response.message}\n\n실외로 이동한 뒤 '내 위치 새로고침'을 누르고 다시 시도해보세요.`,
          [
            { text: '내 위치 새로고침', onPress: () => void refreshUserLocation() },
            { text: '카카오맵 길찾기', onPress: handleOpenMaps },
            { text: '확인', style: 'cancel' },
          ]
        );
      }
    } catch (error: any) {
      Alert.alert(
        '방문 인증 실패',
        `${error.message || '위치 인증에 실패했습니다.'}\n\n잠시 후 내 위치를 새로고침하고 다시 시도해주세요.`,
        [
          { text: '내 위치 새로고침', onPress: () => void refreshUserLocation() },
          { text: '확인', style: 'cancel' },
        ]
      );
    } finally {
      setIsCollecting(false);
    }
  };

  const handleOpenMaps = () => {
    if (!location) return;

    const kakaoUrl = `https://map.kakao.com/link/to/${encodeURIComponent(location.name)},${location.latitude},${location.longitude}`;
    Linking.openURL(kakaoUrl).catch(() => {
      Alert.alert('안내', '지도 앱을 열 수 없습니다.');
    });
  };

  const handleShare = async () => {
    if (!location) return;

    try {
      await Share.share({
        title: location.name,
        message: `두리메이트에서 ${location.name}을(를) 확인해보세요! 🗺️\n${location.description}`,
      });
    } catch (error) {
      console.log('Share error:', error);
    }
  };

  const handleSubmitReview = async () => {
    if (!location || isSubmittingReview) return;
    const trimmed = reviewComment.trim();
    if (!trimmed) {
      Alert.alert('안내', '방문 후기 내용을 입력해주세요.');
      return;
    }
    setIsSubmittingReview(true);
    try {
      const created = await nftService.createLocationReview(location.id, reviewRating, trimmed);
      setReviews(prev => [created, ...prev]);
      setReviewComment('');
      Alert.alert('등록 완료', '인증 방문자 리뷰가 등록되었습니다!');
    } catch (error: any) {
      Alert.alert('등록 실패', error?.message || '방문 인증을 완료한 장소에만 리뷰를 남길 수 있습니다.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  if (isLoading || !location) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={palette.primary} />
        <Text style={styles.loadingText}>장소 정보를 불러오는 중...</Text>
      </View>
    );
  }

  const badgeColor = rarityColorFor(palette, location.rarity);
  const isWithinRange =
    distance !== null && distance * 1000 <= location.collectRadius;

  return (
    <ScrollView style={styles.container}>
      {/* Hero Image */}
      {location.imageUrl ? (
        <Image source={{ uri: location.imageUrl }} style={styles.heroImage} />
      ) : (
        <View style={[styles.heroImage, styles.heroImagePlaceholder]}>
          <Text style={styles.placeholderText}>{location.name[0]}</Text>
        </View>
      )}

      {/* Content sheet overlapping hero */}
      <View style={styles.content}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <View style={[styles.rarityBadge, { backgroundColor: badgeColor }]}>
            <Text style={styles.rarityText}>
              {nftService.getRarityLabel(location.rarity)}
            </Text>
          </View>
          <Text style={styles.title}>{location.name}</Text>
        </View>

        {/* Location Info */}
        <View style={styles.locationInfo}>
          <View style={styles.metaItem}>
            <Icon name="pin" size={14} color={palette.textTertiary} />
            <Text style={styles.locationText}>
              {location.region}, {location.country}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Icon name="grid" size={14} color={palette.textTertiary} />
            <Text style={styles.categoryText}>{location.category}</Text>
          </View>
        </View>

        {/* Description */}
        <Text style={styles.description}>{location.description}</Text>

        {/* Stat tiles */}
        <View style={styles.statsRow}>
          <View style={styles.statTile}>
            <Text style={styles.statValue}>{location.collectRadius}m</Text>
            <Text style={styles.statLabel}>수집 반경</Text>
          </View>
          <View style={styles.statTile}>
            <Text style={styles.statValue}>+{location.pointReward}</Text>
            <Text style={styles.statLabel}>보상 포인트</Text>
          </View>
          {distance !== null && (
            <View style={styles.statTile}>
              <Text
                style={[
                  styles.statValue,
                  isWithinRange && styles.statValueSuccess,
                ]}
              >
                {distance < 1
                  ? `${Math.round(distance * 1000)}m`
                  : `${distance.toFixed(1)}km`}
              </Text>
              <Text style={styles.statLabel}>현재 거리</Text>
            </View>
          )}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={handleOpenMaps}
          >
            <Icon name="nav" size={16} color={palette.ink} />
            <Text style={styles.secondaryButtonText}>카카오맵 길찾기</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} onPress={handleShare}>
            <Icon name="share" size={16} color={palette.ink} />
            <Text style={styles.secondaryButtonText}>공유하기</Text>
          </TouchableOpacity>
        </View>

        {/* Live GPS accuracy & refresh bar */}
        {!isCollected && (
          <View style={styles.gpsStatusBar}>
            <Text style={styles.gpsStatusText}>
              {userLocation?.accuracy != null
                ? `현재 GPS 정확도: 약 ±${Math.round(userLocation.accuracy)}m`
                : 'GPS 위치 신호를 확인 중입니다'}
            </Text>
            <TouchableOpacity
              style={styles.gpsRefreshBtn}
              onPress={() => void refreshUserLocation()}
              disabled={isRefreshingLocation}
            >
              <Text style={styles.gpsRefreshText}>
                {isRefreshingLocation ? '갱신 중...' : '내 위치 새로고침'}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Collect Section */}
        {isCollected ? (
          <View style={styles.collectedBanner}>
            <Icon name="check" size={18} color={palette.primary} />
            <Text style={styles.collectedBannerText}>
              이미 수집한 장소입니다
            </Text>
          </View>
        ) : !userLocation ? (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>
              위치 권한이 필요합니다.{'\n'}설정에서 위치 권한을 허용해주세요.
            </Text>
          </View>
        ) : !isWithinRange ? (
          <View style={styles.warningBanner}>
            <Text style={styles.warningText}>
              수집 범위 밖입니다{'\n'}
              {distance !== null &&
                `${Math.round(
                  distance * 1000 - location.collectRadius
                )}m 더 가까이 이동하세요`}
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.collectButton, isCollecting && styles.collectButtonDisabled]}
            onPress={handleCollect}
            disabled={isCollecting}
          >
            {isCollecting ? (
              <ActivityIndicator color={palette.onPrimary} />
            ) : (
              <Text style={styles.collectButtonText}>방문 인증하고 배지 받기</Text>
            )}
          </TouchableOpacity>
        )}

        {/* Verified Visitor Reviews Section */}
        <View style={styles.reviewSection}>
          <Text style={styles.reviewSectionTitle}>인증 방문자 리뷰 ({reviews.length})</Text>
          <Text style={styles.reviewSectionSub}>
            실제 GPS 방문 인증을 마친 사용자만 후기를 남길 수 있어요.
          </Text>

          {isCollected && (
            <View style={styles.reviewForm}>
              <View style={styles.starRow}>
                {[1, 2, 3, 4, 5].map(star => (
                  <TouchableOpacity key={star} onPress={() => setReviewRating(star)}>
                    <Text
                      style={[
                        styles.starText,
                        star <= reviewRating ? styles.starActive : styles.starInactive,
                      ]}
                    >
                      ★
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                style={styles.reviewInput}
                placeholder="직접 다녀온 솔직한 한 줄 후기를 남겨보세요"
                placeholderTextColor={palette.placeholder}
                value={reviewComment}
                onChangeText={setReviewComment}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={[styles.reviewSubmitBtn, isSubmittingReview && styles.collectButtonDisabled]}
                onPress={handleSubmitReview}
                disabled={isSubmittingReview}
              >
                <Text style={styles.reviewSubmitText}>
                  {isSubmittingReview ? '등록 중...' : '인증 리뷰 남기기'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {reviews.length === 0 ? (
            <Text style={styles.emptyReviewText}>
              아직 등록된 방문 리뷰가 없습니다. 첫 번째 인증 방문자가 되어보세요!
            </Text>
          ) : (
            reviews.map(review => (
              <View key={review.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewerName}>{review.reviewer?.nickname || '방문자'}</Text>
                  <Text style={styles.reviewStars}>
                    {'★'.repeat(review.rating)}
                    {'☆'.repeat(Math.max(0, 5 - review.rating))}
                  </Text>
                </View>
                <Text style={styles.reviewComment}>{review.comment}</Text>
              </View>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
};

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: palette.background,
  },
  loadingText: {
    marginTop: spacing.lg,
    ...type.body,
    color: palette.textTertiary,
  },
  heroImage: {
    width: '100%',
    height: 320,
  },
  heroImagePlaceholder: {
    backgroundColor: palette.surfaceAlt,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 64,
    fontFamily: fonts.display,
    color: palette.textMuted,
  },
  content: {
    backgroundColor: palette.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    marginTop: -28,
    paddingTop: spacing.xxl,
    paddingHorizontal: spacing.screenH,
    paddingBottom: spacing.xxl,
  },
  titleSection: {
    marginBottom: spacing.md,
  },
  rarityBadge: {
    alignSelf: 'flex-start',
    height: 24,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: radii.badge,
    marginBottom: spacing.sm,
  },
  rarityText: {
    ...type.badge,
    color: palette.background,
  },
  title: {
    fontSize: 23,
    fontFamily: fonts.extrabold,
    letterSpacing: -0.46,
    color: palette.ink,
  },
  locationInfo: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.lg,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationText: {
    ...type.bodySmall,
    color: palette.textTertiary,
  },
  categoryText: {
    ...type.bodySmall,
    color: palette.textTertiary,
  },
  description: {
    fontSize: 14,
    fontFamily: fonts.medium,
    color: palette.textSecondary,
    lineHeight: 22,
    marginBottom: spacing.xxl,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.xxl,
  },
  statTile: {
    flex: 1,
    backgroundColor: palette.surface,
    borderRadius: radii.iconButton,
    padding: 11,
    alignItems: 'center',
    gap: 3,
  },
  statValue: {
    fontSize: 15,
    fontFamily: fonts.extrabold,
    color: palette.ink,
  },
  statValueSuccess: {
    color: palette.primary,
  },
  statLabel: {
    fontSize: 10,
    fontFamily: fonts.bold,
    color: palette.textMuted,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    height: 50,
    backgroundColor: palette.surfaceAlt,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontFamily: fonts.bold,
    color: palette.ink,
  },
  collectButton: {
    height: 54,
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    justifyContent: 'center',
    alignItems: 'center',
  },
  collectButtonDisabled: {
    opacity: 0.7,
  },
  collectButtonText: {
    ...type.button,
    color: palette.onPrimary,
  },
  collectedBanner: {
    flexDirection: 'row',
    backgroundColor: palette.primarySoft,
    borderRadius: radii.button,
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  collectedBannerText: {
    ...type.cardTitle,
    color: palette.primary,
  },
  warningBanner: {
    backgroundColor: palette.warningBg,
    borderRadius: radii.button,
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  warningText: {
    ...type.bodySmall,
    color: palette.warningText,
    textAlign: 'center',
    lineHeight: 20,
  },
  gpsStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: palette.surface,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
  },
  gpsStatusText: {
    ...type.caption,
    color: palette.textSecondary,
  },
  gpsRefreshBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.chip,
    backgroundColor: palette.primarySoft,
  },
  gpsRefreshText: {
    ...type.caption,
    fontFamily: fonts.bold,
    color: palette.primary,
  },
  reviewSection: {
    marginTop: spacing.xxl,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: palette.hairline,
    gap: spacing.sm,
  },
  reviewSectionTitle: {
    ...type.heading,
    color: palette.ink,
  },
  reviewSectionSub: {
    ...type.caption,
    color: palette.textSecondary,
    marginBottom: spacing.xs,
  },
  reviewForm: {
    backgroundColor: palette.surface,
    borderRadius: radii.card,
    padding: spacing.md,
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  starRow: {
    flexDirection: 'row',
    gap: 6,
  },
  starText: {
    fontSize: 24,
  },
  starActive: {
    color: palette.rarityLegendary,
  },
  starInactive: {
    color: palette.disabled,
  },
  reviewInput: {
    backgroundColor: palette.background,
    borderRadius: radii.input,
    borderWidth: 1,
    borderColor: palette.hairline,
    padding: spacing.md,
    minHeight: 72,
    textAlignVertical: 'top',
    ...type.bodySmall,
    color: palette.ink,
  },
  reviewSubmitBtn: {
    backgroundColor: palette.primary,
    borderRadius: radii.button,
    paddingVertical: 11,
    alignItems: 'center',
  },
  reviewSubmitText: {
    ...type.bodySmall,
    fontFamily: fonts.bold,
    color: palette.onPrimary,
  },
  emptyReviewText: {
    ...type.bodySmall,
    color: palette.textMuted,
    paddingVertical: spacing.md,
  },
  reviewCard: {
    backgroundColor: palette.surface,
    borderRadius: radii.card,
    padding: spacing.md,
    gap: 4,
  },
  reviewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reviewerName: {
    ...type.bodySmall,
    fontFamily: fonts.bold,
    color: palette.ink,
  },
  reviewStars: {
    ...type.caption,
    color: palette.rarityLegendary,
  },
  reviewComment: {
    ...type.bodySmall,
    color: palette.textSecondary,
    lineHeight: 20,
  },
});

export default LocationDetailScreen;
