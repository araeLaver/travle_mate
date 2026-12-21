/**
 * Map Screen for TravelMate Mobile
 * NFT Collection Map with floating summary, collapsible high-contrast legend,
 * safe-area controls, and theme-aware collection modal
 */

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  Linking,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Circle, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { RootStackParamList, MainTabParamList } from '../navigation/AppNavigator';
import { nftService, NearbyLocation, CollectNftResponse } from '../services/nftService';
import { useTheme } from '../contexts/ThemeContext';
import { getRarityStyle } from '../theme';
import { Badge, Button, StateView } from '../components/ui';

type MapScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Map'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface Props {
  navigation: MapScreenNavigationProp;
}

const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'] as const;

const MapScreen: React.FC<Props> = ({ navigation }) => {
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [currentCenter, setCurrentCenter] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [nearbyLocations, setNearbyLocations] = useState<NearbyLocation[]>([]);
  const [selectedLocation, setSelectedLocation] = useState<NearbyLocation | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshingLocations, setIsRefreshingLocations] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationsError, setLocationsError] = useState<string | null>(null);

  const [isCollecting, setIsCollecting] = useState(false);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [legendExpanded, setLegendExpanded] = useState(false);

  const fetchLocations = useCallback(
    async (latitude: number, longitude: number, showSpinner = false) => {
      if (showSpinner) setIsRefreshingLocations(true);
      setLocationsError(null);
      try {
        const locations = await nftService.getNearbyLocations(latitude, longitude, 10);
        setNearbyLocations(locations);
      } catch (error: any) {
        setLocationsError(error?.message || '주변 장소를 불러오지 못했습니다.');
      } finally {
        if (showSpinner) setIsRefreshingLocations(false);
      }
    },
    []
  );

  const initLocation = useCallback(async () => {
    setIsLoading(true);
    setPermissionDenied(false);
    setLocationError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermissionDenied(true);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      };
      setUserLocation(coords);
      setCurrentCenter(coords);
      await fetchLocations(coords.latitude, coords.longitude);
    } catch (error: any) {
      setLocationError(error?.message || '현재 위치를 확인할 수 없습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setIsLoading(false);
    }
  }, [fetchLocations]);

  useEffect(() => {
    initLocation();
  }, [initLocation]);

  const handleMarkerPress = (location: NearbyLocation) => {
    setSelectedLocation(location);
    setShowCollectModal(true);
  };

  const handleCollect = async () => {
    if (!selectedLocation || !userLocation) return;

    setIsCollecting(true);
    try {
      const response: CollectNftResponse = await nftService.collectNft({
        locationId: selectedLocation.location.id,
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
      });

      if (response.success) {
        Alert.alert(
          '수집 성공!',
          `${selectedLocation.location.name}을(를) 수집했습니다!\n+${response.pointsEarned || selectedLocation.location.pointReward} 포인트`,
          [{ text: '확인', onPress: () => setShowCollectModal(false) }]
        );
        await fetchLocations(userLocation.latitude, userLocation.longitude);
      } else {
        Alert.alert('수집 실패', response.message);
      }
    } catch (error: any) {
      Alert.alert('오류', error?.message || '수집에 실패했습니다.');
    } finally {
      setIsCollecting(false);
    }
  };

  const handleRegionChange = async (region: Region) => {
    setCurrentCenter({ latitude: region.latitude, longitude: region.longitude });
    await fetchLocations(region.latitude, region.longitude);
  };

  const handleRefreshLocations = async () => {
    const target = currentCenter || userLocation;
    if (!target) return;
    await fetchLocations(target.latitude, target.longitude, true);
  };

  const centerOnUser = () => {
    if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion({
        ...userLocation,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      });
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centerState, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          현재 위치와 주변 장소를 확인하는 중...
        </Text>
      </View>
    );
  }

  if (permissionDenied) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 20,
          },
        ]}
      >
        <StateView
          icon="📍"
          title="위치 권한이 필요해요"
          description="지도를 보고 주변 NFT 장소를 수집하려면 설정에서 위치 권한을 허용해주세요."
          actionLabel="설정에서 위치 허용"
          onAction={() => Linking.openSettings()}
          secondaryActionLabel="다시 확인"
          onSecondaryAction={initLocation}
          style={styles.fullWidthState}
        />
      </View>
    );
  }

  if (!userLocation || locationError) {
    return (
      <View
        style={[
          styles.centerState,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + 20,
            paddingBottom: insets.bottom + 20,
          },
        ]}
      >
        <StateView
          icon="⚠️"
          title="위치 정보를 가져올 수 없어요"
          description={locationError || 'GPS 신호 또는 위치 권한 상태를 확인한 뒤 다시 시도해주세요.'}
          actionLabel="다시 시도"
          onAction={initLocation}
          secondaryActionLabel="위치 설정 열기"
          onSecondaryAction={() => Linking.openSettings()}
          style={styles.fullWidthState}
        />
      </View>
    );
  }

  const uncollectedCount = nearbyLocations.filter((item) => !item.isCollected).length;
  const bottomControlOffset = Math.max(insets.bottom, 16);

  const selectedDistanceMeters = selectedLocation
    ? Math.round(selectedLocation.distance * 1000)
    : 0;
  const selectedRadius = selectedLocation?.location.collectRadius || 100;
  const remainingMeters = Math.max(0, selectedDistanceMeters - selectedRadius);
  const canCollectSelected =
    Boolean(selectedLocation) &&
    !selectedLocation?.isCollected &&
    selectedDistanceMeters <= selectedRadius;
  const proximityPercent = selectedLocation
    ? selectedDistanceMeters <= selectedRadius
      ? 100
      : Math.max(8, Math.min(95, Math.round((selectedRadius / Math.max(selectedDistanceMeters, 1)) * 100)))
    : 0;
  const selectedRarityStyle = selectedLocation
    ? getRarityStyle(selectedLocation.location.rarity, isDark)
    : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFillObject}
        initialRegion={{
          ...userLocation,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }}
        onRegionChangeComplete={handleRegionChange}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {nearbyLocations.map((item) => {
          const rarityStyle = getRarityStyle(item.location.rarity, isDark);
          return (
            <React.Fragment key={item.location.id}>
              <Marker
                coordinate={{
                  latitude: item.location.latitude,
                  longitude: item.location.longitude,
                }}
                onPress={() => handleMarkerPress(item)}
                pinColor={item.isCollected ? '#94A3B8' : rarityStyle.bg}
              />
              {!item.isCollected && (
                <Circle
                  center={{
                    latitude: item.location.latitude,
                    longitude: item.location.longitude,
                  }}
                  radius={item.location.collectRadius}
                  fillColor="rgba(79, 70, 229, 0.12)"
                  strokeColor="rgba(79, 70, 229, 0.45)"
                  strokeWidth={1.5}
                />
              )}
            </React.Fragment>
          );
        })}
      </MapView>

      {/* Top Floating Summary Bar */}
      <View
        style={[
          styles.topOverlay,
          { top: insets.top + 12 },
        ]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.summaryBar,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
            },
            shadows.md,
          ]}
        >
          <View style={styles.summaryTextGroup}>
            <View style={styles.summaryTitleRow}>
              <Text style={[styles.summaryTitle, { color: colors.textPrimary }]}>
                주변 수집 가능 {uncollectedCount}곳
              </Text>
              <Badge
                label={`총 ${nearbyLocations.length}곳`}
                tone="primary"
                size="sm"
              />
            </View>
            {locationsError ? (
              <Text style={[styles.summaryError, { color: colors.errorText }]} numberOfLines={1}>
                {locationsError}
              </Text>
            ) : (
              <Text style={[styles.summarySubtitle, { color: colors.textMuted }]} numberOfLines={1}>
                마커를 탭해 거리 확인 및 NFT 수집
              </Text>
            )}
          </View>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="주변 장소 새로고침"
            accessibilityState={{ busy: isRefreshingLocations }}
            activeOpacity={0.78}
            style={[
              styles.refreshButton,
              {
                backgroundColor: colors.primarySoft,
                borderColor: colors.primaryBorder,
                borderRadius: radii.md,
              },
            ]}
            onPress={handleRefreshLocations}
            disabled={isRefreshingLocations}
          >
            {isRefreshingLocations ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.refreshIcon, { color: colors.primary }]}>↻</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom Floating Controls (Collapsible Legend + My Location Button) */}
      <View
        style={[
          styles.bottomControls,
          { bottom: bottomControlOffset },
        ]}
        pointerEvents="box-none"
      >
        {/* Collapsible High-Contrast Legend */}
        <View
          style={[
            styles.legendCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radii.lg,
            },
            shadows.md,
          ]}
        >
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={legendExpanded ? '희귀도 범례 접기' : '희귀도 범례 펼치기'}
            accessibilityState={{ expanded: legendExpanded }}
            activeOpacity={0.78}
            onPress={() => setLegendExpanded((prev) => !prev)}
            style={styles.legendToggleRow}
          >
            <View style={styles.legendDotsPreview}>
              {RARITIES.map((rarity) => (
                <View
                  key={rarity}
                  style={[
                    styles.legendMiniDot,
                    { backgroundColor: getRarityStyle(rarity, isDark).bg },
                  ]}
                />
              ))}
            </View>
            <Text style={[styles.legendToggleText, { color: colors.textPrimary }]}>
              희귀도 {legendExpanded ? '▾' : '▸'}
            </Text>
          </TouchableOpacity>

          {legendExpanded && (
            <View style={[styles.legendExpandedList, { borderTopColor: colors.divider }]}>
              {RARITIES.map((rarity) => {
                const rarityStyle = getRarityStyle(rarity, isDark);
                return (
                  <View key={rarity} style={styles.legendItem}>
                    <View
                      style={[styles.legendDot, { backgroundColor: rarityStyle.bg }]}
                    />
                    <Text style={[styles.legendText, { color: colors.textSecondary }]}>
                      {nftService.getRarityLabel(rarity)}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* My Location Button */}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="내 현재 위치로 지도 이동"
          activeOpacity={0.8}
          style={[
            styles.myLocationButton,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
            shadows.md,
          ]}
          onPress={centerOnUser}
        >
          <Text style={styles.myLocationIcon} accessibilityElementsHidden>
            📍
          </Text>
        </TouchableOpacity>
      </View>

      {/* Collect Modal */}
      <Modal
        visible={showCollectModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowCollectModal(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setShowCollectModal(false)}
            accessibilityLabel="모달 배경 닫기"
          />
          <View
            style={[
              styles.modalContent,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 20) + 8,
              },
              shadows.lg,
            ]}
          >
            {selectedLocation && selectedRarityStyle && (
              <>
                <View style={styles.modalHandleWrap}>
                  <View style={[styles.modalHandle, { backgroundColor: colors.borderStrong }]} />
                </View>

                <View style={styles.modalHeader}>
                  <View style={styles.modalTitleGroup}>
                    <Badge
                      label={nftService.getRarityLabel(selectedLocation.location.rarity)}
                      backgroundColor={selectedRarityStyle.bg}
                      textColor={selectedRarityStyle.text}
                      size="md"
                    />
                    <Text
                      style={[styles.modalTitle, { color: colors.textPrimary }]}
                      numberOfLines={2}
                    >
                      {selectedLocation.location.name}
                    </Text>
                  </View>

                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="수집 창 닫기"
                    onPress={() => setShowCollectModal(false)}
                    style={[
                      styles.closeButton,
                      { backgroundColor: colors.surfaceMuted },
                    ]}
                    hitSlop={theme.layout.hitSlop}
                  >
                    <Text style={[styles.closeButtonText, { color: colors.textSecondary }]}>
                      ✕
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.modalDescription, { color: colors.textSecondary }]}>
                  {selectedLocation.location.description}
                </Text>

                {/* Metrics Grid */}
                <View
                  style={[
                    styles.modalInfoGrid,
                    {
                      backgroundColor: colors.surfaceMuted,
                      borderColor: colors.border,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <View style={styles.metricCell}>
                    <Text style={[styles.metricLabel, { color: colors.textMuted }]}>현재 거리</Text>
                    <Text
                      style={[
                        styles.metricValue,
                        { color: canCollectSelected ? colors.successText : colors.textPrimary },
                      ]}
                    >
                      {selectedLocation.distance < 1
                        ? `${selectedDistanceMeters}m`
                        : `${selectedLocation.distance.toFixed(1)}km`}
                    </Text>
                  </View>

                  <View style={[styles.metricDivider, { backgroundColor: colors.divider }]} />

                  <View style={styles.metricCell}>
                    <Text style={[styles.metricLabel, { color: colors.textMuted }]}>수집 반경</Text>
                    <Text style={[styles.metricValue, { color: colors.textPrimary }]}>
                      {selectedRadius}m
                    </Text>
                  </View>

                  <View style={[styles.metricDivider, { backgroundColor: colors.divider }]} />

                  <View style={styles.metricCell}>
                    <Text style={[styles.metricLabel, { color: colors.textMuted }]}>보상 포인트</Text>
                    <Text style={[styles.metricValue, { color: colors.primary }]}>
                      +{selectedLocation.location.pointReward}P
                    </Text>
                  </View>
                </View>

                {/* Distance / Collection Progress Status */}
                {selectedLocation.isCollected ? (
                  <View
                    style={[
                      styles.statusBanner,
                      {
                        backgroundColor: colors.successBg,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <Text style={[styles.statusBannerTitle, { color: colors.successText }]}>
                      ✅ 이미 수집한 장소입니다
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.progressBox,
                      {
                        backgroundColor: canCollectSelected ? colors.successBg : colors.warningBg,
                        borderRadius: radii.md,
                      },
                    ]}
                  >
                    <View style={styles.progressHeader}>
                      <Text
                        style={[
                          styles.progressTitle,
                          { color: canCollectSelected ? colors.successText : colors.warningText },
                        ]}
                      >
                        {canCollectSelected
                          ? '수집 범위 안에 도착했어요!'
                          : `수집 범위까지 ${remainingMeters.toLocaleString()}m 남음`}
                      </Text>
                      <Text
                        style={[
                          styles.progressPercent,
                          { color: canCollectSelected ? colors.successText : colors.warningText },
                        ]}
                      >
                        {proximityPercent}%
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.progressTrack,
                        { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.12)' },
                      ]}
                    >
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${proximityPercent}%`,
                            backgroundColor: canCollectSelected ? colors.success : colors.warning,
                          },
                        ]}
                      />
                    </View>
                  </View>
                )}

                {/* Actions */}
                <View style={styles.modalActions}>
                  {canCollectSelected && (
                    <Button
                      title="NFT 수집하기"
                      onPress={handleCollect}
                      variant="primary"
                      size="lg"
                      fullWidth
                      loading={isCollecting}
                      accessibilityLabel={`${selectedLocation.location.name} NFT 수집하기`}
                    />
                  )}

                  <Button
                    title="상세 정보 보기"
                    onPress={() => {
                      setShowCollectModal(false);
                      navigation.navigate('LocationDetail', {
                        locationId: selectedLocation.location.id,
                      });
                    }}
                    variant={canCollectSelected ? 'outline' : 'primary'}
                    size="md"
                    fullWidth
                    accessibilityLabel={`${selectedLocation.location.name} 상세 정보 보기`}
                  />
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  loadingText: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '500',
  },
  topOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    paddingVertical: 10,
    paddingLeft: 14,
    paddingRight: 10,
    gap: 12,
  },
  summaryTextGroup: {
    flex: 1,
  },
  summaryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  summarySubtitle: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 3,
  },
  summaryError: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 3,
  },
  refreshButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshIcon: {
    fontSize: 22,
    fontWeight: '700',
  },
  bottomControls: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  legendCard: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    maxWidth: 210,
  },
  legendToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 28,
  },
  legendDotsPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendMiniDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendToggleText: {
    fontSize: 13,
    fontWeight: '700',
  },
  legendExpandedList: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '600',
  },
  myLocationButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  myLocationIcon: {
    fontSize: 22,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  modalHandleWrap: {
    alignItems: 'center',
    paddingBottom: 12,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 10,
  },
  modalTitleGroup: {
    flex: 1,
    gap: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 26,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalDescription: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 16,
  },
  modalInfoGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingVertical: 14,
    marginBottom: 14,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  metricDivider: {
    width: 1,
    height: 28,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 16,
    fontWeight: '800',
  },
  statusBanner: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  statusBannerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  progressBox: {
    padding: 14,
    marginBottom: 14,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  progressTitle: {
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
  },
  progressPercent: {
    fontSize: 13,
    fontWeight: '800',
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  modalActions: {
    gap: 10,
  },
});

export default MapScreen;
