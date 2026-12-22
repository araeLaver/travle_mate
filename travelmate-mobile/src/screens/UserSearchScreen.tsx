/**
 * User Search & Recommendation Screen
 * Debounced search (300ms), WCAG AA badges, theme support, and unified loading/empty/error states
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  Image,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { apiClient } from '../services/apiClient';
import { useTheme } from '../contexts/ThemeContext';
import { Badge, StateView } from '../components/ui';
import { ListSkeleton } from '../components/SkeletonLoader';

type UserSearchScreenNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'UserSearch'
>;

interface Props {
  navigation: UserSearchScreenNavigationProp;
}

interface UserProfile {
  id: number;
  nickname: string;
  profileImageUrl?: string;
  bio?: string;
  travelStyle?: string;
  compatibilityScore?: number;
  totalTrips: number;
  averageRating: number;
  isVerified: boolean;
}

const SEARCH_DEBOUNCE_MS = 300;

const UserSearchScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useTheme();
  const { colors, radii, layout, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [recommended, setRecommended] = useState<UserProfile[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [searchLoading, setSearchLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [recommendError, setRecommendError] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const searchRequestIdRef = useRef(0);

  const trimmedQuery = query.trim();
  const trimmedDebounced = debouncedQuery.trim();
  const searchMode = trimmedDebounced.length >= 2;

  // Debounce search query by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [query]);

  const loadRecommendations = useCallback(async (showLoader = false) => {
    if (showLoader) {
      setInitialLoading(true);
    }
    try {
      setRecommendError(null);
      const data = await apiClient.get<UserProfile[]>('/matching/recommendations');
      setRecommended(data);
    } catch (error) {
      console.log('Failed to load recommendations:', error);
      setRecommendError('추천 동행자 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setInitialLoading(false);
    }
  }, []);

  const performSearch = useCallback(async (keyword: string) => {
    const requestId = ++searchRequestIdRef.current;
    setSearchLoading(true);
    setSearchError(null);
    try {
      const data = await apiClient.get<UserProfile[]>(
        `/users/search?q=${encodeURIComponent(keyword)}`
      );
      if (requestId === searchRequestIdRef.current) {
        setUsers(data);
      }
    } catch (error) {
      console.log('Search error:', error);
      if (requestId === searchRequestIdRef.current) {
        setSearchError('동행자 검색 중 오류가 발생했습니다. 네트워크 상태를 확인해주세요.');
      }
    } finally {
      if (requestId === searchRequestIdRef.current) {
        setSearchLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadRecommendations(true);
  }, [loadRecommendations]);

  useEffect(() => {
    if (trimmedDebounced.length < 2) {
      searchRequestIdRef.current += 1;
      setUsers([]);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    performSearch(trimmedDebounced);
  }, [trimmedDebounced, performSearch]);

  const handleClearSearch = () => {
    setQuery('');
    setDebouncedQuery('');
    setUsers([]);
    setSearchError(null);
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    if (searchMode) {
      await performSearch(trimmedDebounced);
    } else {
      await loadRecommendations(false);
    }
    setRefreshing(false);
  }, [searchMode, performSearch, trimmedDebounced, loadRecommendations]);

  const navigateToProfile = (userId: number) => {
    navigation.navigate('UserProfile', { userId });
  };

  const renderUserCard = ({ item }: { item: UserProfile }) => (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${item.nickname} 프로필 보기${
        item.isVerified ? ', 인증된 사용자' : ''
      }${item.travelStyle ? `, 여행 스타일 ${item.travelStyle}` : ''}${
        item.compatibilityScore != null ? `, 호환도 ${item.compatibilityScore}%` : ''
      }`}
      activeOpacity={0.78}
      style={[
        styles.userCard,
        shadows.sm,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radii.lg,
        },
      ]}
      onPress={() => navigateToProfile(item.id)}
    >
      {item.profileImageUrl ? (
        <Image source={{ uri: item.profileImageUrl }} style={styles.avatar} />
      ) : (
        <View
          style={[
            styles.avatarPlaceholder,
            { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
          ]}
        >
          <Text style={[styles.avatarInitial, { color: colors.primary }]}>
            {item.nickname?.[0]?.toUpperCase() || 'U'}
          </Text>
        </View>
      )}

      <View style={styles.userInfo}>
        <View style={styles.nameRow}>
          <Text style={[styles.nickname, { color: colors.textPrimary }]} numberOfLines={1}>
            {item.nickname}
          </Text>
          {item.isVerified && <Badge label="✓ 인증" tone="info" size="sm" />}
        </View>

        {item.bio ? (
          <Text style={[styles.bio, { color: colors.textSecondary }]} numberOfLines={1}>
            {item.bio}
          </Text>
        ) : null}

        <View style={styles.statsRow}>
          {item.travelStyle ? (
            <Badge label={item.travelStyle} tone="primary" size="sm" />
          ) : null}
          <Text style={[styles.statText, { color: colors.textMuted }]}>
            {item.totalTrips}회 동행
          </Text>
          {item.averageRating > 0 && (
            <Text style={[styles.ratingText, { color: colors.warningText }]}>
              ★ {item.averageRating.toFixed(1)}
            </Text>
          )}
        </View>
      </View>

      {item.compatibilityScore != null && (
        <View
          style={[
            styles.scoreContainer,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primaryBorder,
              borderRadius: radii.md,
            },
          ]}
        >
          <Text style={[styles.scoreValue, { color: colors.primary }]}>
            {item.compatibilityScore}%
          </Text>
          <Text style={[styles.scoreLabel, { color: colors.textSecondary }]}>호환</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const isLoading = searchMode ? searchLoading : initialLoading;
  const activeError = searchMode ? searchError : recommendError;
  const displayData = searchMode ? users : recommended;

  const renderEmptyOrError = () => {
    if (activeError) {
      return (
        <StateView
          icon="⚠️"
          title={
            searchMode
              ? '검색 결과를 불러오지 못했어요'
              : '추천 동행자를 불러오지 못했어요'
          }
          description={activeError}
          actionLabel="다시 시도"
          onAction={() =>
            searchMode ? performSearch(trimmedDebounced) : loadRecommendations(true)
          }
          secondaryActionLabel={searchMode ? '검색 초기화' : undefined}
          onSecondaryAction={searchMode ? handleClearSearch : undefined}
          style={styles.stateView}
        />
      );
    }

    if (searchMode) {
      return (
        <StateView
          icon="🔍"
          title="검색 결과가 없어요"
          description={`'${trimmedDebounced}'에 해당하는 동행자를 찾지 못했어요.`}
          actionLabel="검색 초기화"
          onAction={handleClearSearch}
          style={styles.stateView}
        />
      );
    }

    return (
      <StateView
        icon="🧳"
        title="추천 동행자가 없어요"
        description="잠시 후 다시 확인하거나 닉네임·여행지로 직접 검색해보세요."
        actionLabel="새로고침"
        onAction={() => loadRecommendations(true)}
        style={styles.stateView}
      />
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.surface,
              borderColor: isSearchFocused ? colors.inputFocusBorder : colors.inputBorder,
              borderWidth: isSearchFocused ? 1.5 : 1,
              borderRadius: radii.md,
            },
          ]}
        >
          <Text style={styles.searchIcon} accessibilityElementsHidden>
            🔍
          </Text>
          <TextInput
            style={[styles.searchInput, { color: colors.textPrimary }]}
            placeholder="닉네임 또는 여행지로 검색 (2자 이상)"
            placeholderTextColor={colors.placeholder}
            value={query}
            onChangeText={setQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel="동행자 검색"
          />
          {query.length > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="검색어 지우기"
              hitSlop={layout.hitSlop}
              style={styles.clearButton}
              onPress={handleClearSearch}
            >
              <Text style={[styles.clearButtonText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {trimmedQuery.length === 1 && (
          <Text style={[styles.searchHint, { color: colors.textMuted }]}>
            2자 이상 입력하면 자동으로 검색됩니다.
          </Text>
        )}
      </View>

      {/* Section Title */}
      {!searchMode ? (
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>추천 동행자</Text>
          {recommended.length > 0 && (
            <Badge label={`${recommended.length}명`} tone="neutral" size="sm" />
          )}
        </View>
      ) : (
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            '{trimmedDebounced}' 검색 결과
          </Text>
          {!searchLoading && !searchError && (
            <Badge label={`${users.length}명`} tone="primary" size="sm" />
          )}
        </View>
      )}

      {/* Content */}
      {isLoading ? (
        <ListSkeleton count={5} />
      ) : (
        <FlatList
          data={activeError ? [] : displayData}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderUserCard}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 24) },
            (activeError || displayData.length === 0) && styles.emptyListContent,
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
          keyboardShouldPersistTaps="handled"
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    paddingRight: 4,
    minHeight: 48,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 15,
    paddingVertical: 10,
  },
  clearButton: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clearButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  searchHint: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 6,
    marginLeft: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 4,
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  stateView: {
    marginVertical: 12,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarPlaceholder: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitial: {
    fontSize: 20,
    fontWeight: '800',
  },
  userInfo: {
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
  bio: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 8,
  },
  statText: {
    fontSize: 12,
    fontWeight: '500',
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scoreContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    minWidth: 58,
  },
  scoreValue: {
    fontSize: 15,
    fontWeight: '800',
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
});

export default UserSearchScreen;
