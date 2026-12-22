/**
 * Collection Screen for TravelMate Mobile
 * Responsive 2-column NFT grid with rarity filter chips, high-contrast badges,
 * theme support, and unified loading/empty/error states
 */

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Image,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CompositeNavigationProp } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { RootStackParamList, MainTabParamList } from '../navigation/AppNavigator';
import { nftService, NftCollection } from '../services/nftService';
import { useTheme } from '../contexts/ThemeContext';
import { getRarityStyle } from '../theme';
import { Badge, BadgeTone, StateView } from '../components/ui';
import { GridCardSkeleton } from '../components/SkeletonLoader';

type CollectionScreenNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, 'Collection'>,
  NativeStackNavigationProp<RootStackParamList>
>;

interface Props {
  navigation: CollectionScreenNavigationProp;
}

type RarityFilter = 'ALL' | 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';

const RARITY_FILTERS: { key: RarityFilter; label: string }[] = [
  { key: 'ALL', label: '전체' },
  { key: 'COMMON', label: '일반' },
  { key: 'UNCOMMON', label: '고급' },
  { key: 'RARE', label: '희귀' },
  { key: 'EPIC', label: '영웅' },
  { key: 'LEGENDARY', label: '전설' },
];

const CollectionScreen: React.FC<Props> = ({ navigation }) => {
  const { theme, isDark } = useTheme();
  const { colors, radii, shadows } = theme;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [collections, setCollections] = useState<NftCollection[]>([]);
  const [selectedRarity, setSelectedRarity] = useState<RarityFilter>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const horizontalPadding = 20;
  const columnGap = 12;
  const cardWidth = Math.max(Math.floor((width - horizontalPadding * 2 - columnGap) / 2), 132);

  const fetchCollections = useCallback(async (pageNum: number = 0, isRefresh: boolean = false) => {
    setError(null);
    try {
      const response = await nftService.getMyCollection(pageNum, 20);

      if (isRefresh || pageNum === 0) {
        setCollections(response.content);
      } else {
        setCollections((prev) => [...prev, ...response.content]);
      }

      setTotalPages(response.totalPages);
      setTotalElements(response.totalElements);
      setPage(pageNum);
    } catch (err: any) {
      if (pageNum === 0) {
        setError(err?.message || '컬렉션 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
      }
    } finally {
      setIsLoading(false);
      setRefreshing(false);
      setIsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    fetchCollections(0);
  }, [fetchCollections]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchCollections(0, true);
  }, [fetchCollections]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || page >= totalPages - 1) return;

    setIsLoadingMore(true);
    await fetchCollections(page + 1);
  }, [fetchCollections, isLoadingMore, page, totalPages]);

  const handleItemPress = (collection: NftCollection) => {
    navigation.navigate('LocationDetail', { locationId: collection.locationId });
  };

  const rarityCounts = useMemo(() => {
    const counts: Record<RarityFilter, number> = {
      ALL: totalElements || collections.length,
      COMMON: 0,
      UNCOMMON: 0,
      RARE: 0,
      EPIC: 0,
      LEGENDARY: 0,
    };
    for (const item of collections) {
      const key = item.rarity?.toUpperCase() as RarityFilter;
      if (key in counts) {
        counts[key] += 1;
      }
    }
    return counts;
  }, [collections, totalElements]);

  const filteredCollections = useMemo(() => {
    if (selectedRarity === 'ALL') return collections;
    return collections.filter((item) => item.rarity?.toUpperCase() === selectedRarity);
  }, [collections, selectedRarity]);

  const getMintStatusTone = (status: string): BadgeTone => {
    const toneMap: Record<string, BadgeTone> = {
      NOT_MINTED: 'neutral',
      MINTING: 'warning',
      MINTED: 'success',
      FAILED: 'error',
    };
    return toneMap[status] || 'neutral';
  };

  const renderItem = ({ item }: { item: NftCollection }) => {
    const rarityStyle = getRarityStyle(item.rarity, isDark);
    const collectedDate = new Date(item.collectedAt).toLocaleDateString('ko-KR');

    return (
      <TouchableOpacity
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`${item.locationName}, ${nftService.getRarityLabel(item.rarity)}, ${nftService.getMintStatusLabel(item.mintStatus)}, 수집일 ${collectedDate}`}
        style={[
          styles.card,
          {
            width: cardWidth,
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
          },
          !isDark && shadows.sm,
        ]}
        onPress={() => handleItemPress(item)}
      >
        <View style={styles.cardImageWrap}>
          {item.imageUrl ? (
            <Image
              source={{ uri: item.imageUrl }}
              style={[styles.cardImage, { height: Math.round(cardWidth * 0.9) }]}
            />
          ) : (
            <View
              style={[
                styles.cardImage,
                styles.cardImagePlaceholder,
                {
                  height: Math.round(cardWidth * 0.9),
                  backgroundColor: colors.surfaceMuted,
                },
              ]}
            >
              <Text style={[styles.placeholderText, { color: colors.textMuted }]}>
                {item.locationName[0]}
              </Text>
            </View>
          )}
          <View style={styles.rarityOverlay}>
            <Badge
              label={nftService.getRarityLabel(item.rarity)}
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
            {item.locationName}
          </Text>

          <View style={styles.badgeRow}>
            <Badge
              label={nftService.getMintStatusLabel(item.mintStatus)}
              tone={getMintStatusTone(item.mintStatus)}
              size="sm"
            />
          </View>

          <Text style={[styles.dateText, { color: colors.textMuted }]}>
            {collectedDate}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderHeader = () => (
    <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
      <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>내 컬렉션</Text>
      <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
        총 {totalElements.toLocaleString()}개의 여행 NFT를 수집했어요
      </Text>

      {/* Rarity Filter Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
        style={styles.filterScroll}
      >
        {RARITY_FILTERS.map((filter) => {
          const isSelected = selectedRarity === filter.key;
          const count = rarityCounts[filter.key];
          const rarityStyle =
            filter.key !== 'ALL' ? getRarityStyle(filter.key, isDark) : null;

          return (
            <TouchableOpacity
              key={filter.key}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${filter.label} 필터, ${count}개`}
              activeOpacity={0.78}
              onPress={() => setSelectedRarity(filter.key)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: isSelected
                    ? rarityStyle
                      ? rarityStyle.bg
                      : colors.primary
                    : colors.surface,
                  borderColor: isSelected
                    ? rarityStyle
                      ? rarityStyle.bg
                      : colors.primary
                    : colors.borderStrong,
                  borderRadius: radii.full,
                },
              ]}
            >
              {rarityStyle && !isSelected ? (
                <View style={[styles.filterDot, { backgroundColor: rarityStyle.dot }]} />
              ) : null}
              <Text
                style={[
                  styles.filterChipText,
                  {
                    color: isSelected ? colors.onPrimary : colors.textPrimary,
                  },
                ]}
              >
                {filter.label}
              </Text>
              <Text
                style={[
                  styles.filterChipCount,
                  {
                    color: isSelected ? colors.onPrimaryMuted : colors.textMuted,
                  },
                ]}
              >
                {count}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  const renderEmpty = () => {
    if (error) {
      return (
        <StateView
          icon="⚠️"
          title="컬렉션을 불러오지 못했어요"
          description={error}
          actionLabel="다시 시도"
          onAction={() => {
            setIsLoading(true);
            fetchCollections(0, true);
          }}
        />
      );
    }

    if (collections.length > 0 && selectedRarity !== 'ALL') {
      const selectedLabel =
        RARITY_FILTERS.find((f) => f.key === selectedRarity)?.label || selectedRarity;
      return (
        <StateView
          icon="🔎"
          title={`${selectedLabel} 등급 NFT가 아직 없어요`}
          description="다른 희귀도 필터를 선택하거나 지도에서 새로운 장소를 수집해보세요."
          actionLabel="전체 컬렉션 보기"
          onAction={() => setSelectedRarity('ALL')}
          secondaryActionLabel="지도에서 장소 찾기"
          onSecondaryAction={() => navigation.navigate('Map')}
        />
      );
    }

    return (
      <StateView
        icon="🗺️"
        title="아직 수집한 NFT가 없어요"
        description="지도에서 주변 여행 장소를 찾아 첫 번째 NFT를 수집해보세요!"
        actionLabel="지도에서 장소 찾기"
        onAction={() => navigation.navigate('Map')}
      />
    );
  };

  const renderFooter = () => {
    if (!isLoadingMore) return null;
    return (
      <View style={styles.footer}>
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  };

  if (isLoading) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + 16,
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>내 컬렉션</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textSecondary, marginBottom: 20 }]}>
          컬렉션을 불러오는 중...
        </Text>
        <View style={styles.skeletonGrid}>
          {[0, 1, 2].map((rowIndex) => (
            <View key={rowIndex} style={styles.skeletonRow}>
              <GridCardSkeleton />
              <GridCardSkeleton />
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={error ? [] : filteredCollections}
        renderItem={renderItem}
        keyExtractor={(item) => item.id.toString()}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 20 },
        ]}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        onEndReached={selectedRarity === 'ALL' ? loadMore : undefined}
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
  listContent: {
    paddingHorizontal: 20,
    flexGrow: 1,
  },
  header: {
    paddingBottom: 18,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 5,
  },
  filterScroll: {
    marginTop: 16,
    marginHorizontal: -20,
  },
  filterRow: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 38,
  },
  filterDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterChipCount: {
    fontSize: 12,
    fontWeight: '700',
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  cardImageWrap: {
    position: 'relative',
  },
  cardImage: {
    width: '100%',
  },
  cardImagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 32,
    fontWeight: '700',
  },
  rarityOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
  },
  cardContent: {
    padding: 12,
    gap: 8,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    fontWeight: '500',
  },
  footer: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  skeletonGrid: {
    gap: 10,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: 8,
  },
});

export default CollectionScreen;
