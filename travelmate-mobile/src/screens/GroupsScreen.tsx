/**
 * Groups Screen for TravelMate Mobile
 * Displays list of user's groups and public groups with WCAG AA contrast and safe area support
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import { chatService, TravelGroup } from '../services/chatService';
import { useTheme } from '../contexts/ThemeContext';
import { Badge, StateView } from '../components/ui';
import { ListSkeleton } from '../components/SkeletonLoader';

type GroupsScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'Groups'>;

interface Props {
  navigation: GroupsScreenNavigationProp;
}

type TabType = 'my' | 'public';

const SEARCH_DEBOUNCE_MS = 300;

const GroupsScreen: React.FC<Props> = ({ navigation }) => {
  const { theme } = useTheme();
  const { colors, radii, layout, shadows } = theme;
  const insets = useSafeAreaInsets();

  const [activeTab, setActiveTab] = useState<TabType>('my');
  const [myGroups, setMyGroups] = useState<TravelGroup[]>([]);
  const [publicGroups, setPublicGroups] = useState<TravelGroup[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSearchingPublic, setIsSearchingPublic] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [unreadCounts, setUnreadCounts] = useState<Record<number, number>>({});
  const [myError, setMyError] = useState<string | null>(null);
  const [publicError, setPublicError] = useState<string | null>(null);

  const hasInitialLoadedRef = useRef(false);
  const publicRequestIdRef = useRef(0);

  // Debounce search query (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchMyGroups = useCallback(async () => {
    try {
      setMyError(null);
      const [groups, unreads] = await Promise.all([
        chatService.getMyGroups(),
        chatService.getUnreadCounts(),
      ]);
      setMyGroups(groups);
      setUnreadCounts(unreads);
    } catch (error) {
      console.error('Failed to fetch my groups:', error);
      setMyError('참여 중인 그룹 목록을 불러오지 못했습니다. 네트워크를 확인해주세요.');
    }
  }, []);

  const fetchPublicGroups = useCallback(async (query: string) => {
    const requestId = ++publicRequestIdRef.current;
    try {
      setPublicError(null);
      const response = await chatService.getPublicGroups(query || undefined);
      if (requestId === publicRequestIdRef.current) {
        setPublicGroups(response.content);
      }
    } catch (error) {
      console.error('Failed to fetch public groups:', error);
      if (requestId === publicRequestIdRef.current) {
        setPublicError('공개 그룹 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
      }
    }
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    await Promise.all([fetchMyGroups(), fetchPublicGroups(debouncedQuery)]);
    hasInitialLoadedRef.current = true;
    setIsLoading(false);
  }, [fetchMyGroups, fetchPublicGroups, debouncedQuery]);

  // Initial load once
  useEffect(() => {
    let active = true;
    (async () => {
      setIsLoading(true);
      await Promise.all([fetchMyGroups(), fetchPublicGroups('')]);
      if (active) {
        hasInitialLoadedRef.current = true;
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchMyGroups, fetchPublicGroups]);

  // Fetch public groups when debounced search query changes
  useEffect(() => {
    if (!hasInitialLoadedRef.current) return;

    let active = true;
    setIsSearchingPublic(true);
    fetchPublicGroups(debouncedQuery).finally(() => {
      if (active) {
        setIsSearchingPublic(false);
      }
    });

    return () => {
      active = false;
    };
  }, [debouncedQuery, fetchPublicGroups]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([fetchMyGroups(), fetchPublicGroups(debouncedQuery)]);
    setRefreshing(false);
  }, [fetchMyGroups, fetchPublicGroups, debouncedQuery]);

  const handleGroupPress = (group: TravelGroup) => {
    if (group.isMember) {
      navigation.navigate('ChatRoom', { groupId: group.id, groupName: group.name });
    } else {
      Alert.alert(
        '그룹 참여',
        `${group.name} 그룹에 참여하시겠습니까?`,
        [
          { text: '취소', style: 'cancel' },
          {
            text: '참여',
            onPress: async () => {
              try {
                await chatService.joinGroup(group.id);
                Alert.alert('성공', '그룹에 참여했습니다.');
                await Promise.all([fetchMyGroups(), fetchPublicGroups(debouncedQuery)]);
              } catch (error) {
                Alert.alert('오류', '그룹 참여에 실패했습니다.');
              }
            },
          },
        ]
      );
    }
  };

  const handleCreateGroup = () => {
    navigation.navigate('CreateGroup');
  };

  const handleClearSearch = () => {
    setSearchQuery('');
  };

  const renderGroupItem = ({ item }: { item: TravelGroup }) => {
    const unreadCount = unreadCounts[item.id] ?? item.unreadCount ?? 0;

    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, 멤버 ${item.memberCount}/${item.maxMembers}명${
          !item.isPublic ? ', 비공개 그룹' : ''
        }${unreadCount > 0 ? `, 읽지 않은 메시지 ${unreadCount}개` : ''}`}
        style={[
          styles.groupItem,
          shadows.sm,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radii.lg,
          },
        ]}
        onPress={() => handleGroupPress(item)}
        activeOpacity={0.75}
      >
        <View style={styles.groupImageContainer}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={styles.groupImage} />
          ) : (
            <View
              style={[
                styles.groupImage,
                styles.groupImagePlaceholder,
                { backgroundColor: colors.primarySoft, borderColor: colors.primaryBorder },
              ]}
            >
              <Text style={[styles.groupImageText, { color: colors.primary }]}>
                {item.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {unreadCount > 0 && (
            <View
              style={[
                styles.unreadBadge,
                { backgroundColor: colors.error, borderColor: colors.surface },
              ]}
            >
              <Text style={styles.unreadBadgeText}>
                {unreadCount > 99 ? '99+' : unreadCount}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.groupInfo}>
          <View style={styles.groupHeader}>
            <Text style={[styles.groupName, { color: colors.textPrimary }]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.lastMessage && (
              <Text style={[styles.lastMessageTime, { color: colors.textMuted }]}>
                {chatService.formatMessageTime(item.lastMessage.createdAt)}
              </Text>
            )}
          </View>

          {item.lastMessage ? (
            <Text style={[styles.lastMessage, { color: colors.textSecondary }]} numberOfLines={1}>
              {item.lastMessage.senderNickname}: {item.lastMessage.content}
            </Text>
          ) : (
            <Text style={[styles.groupDescription, { color: colors.textMuted }]} numberOfLines={1}>
              {item.description || '아직 소개가 작성되지 않았습니다.'}
            </Text>
          )}

          <View style={styles.groupMeta}>
            <Badge
              label={`멤버 ${item.memberCount}/${item.maxMembers}`}
              tone="neutral"
              size="sm"
            />
            {!item.isPublic && <Badge label="비공개" tone="warning" size="sm" />}
            {activeTab === 'public' && item.isMember && (
              <Badge label="참여중" tone="success" size="sm" />
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const activeError = activeTab === 'my' ? myError : publicError;
  const activeData = activeTab === 'my' ? myGroups : publicGroups;

  const renderEmptyOrError = () => {
    if (activeError) {
      return (
        <StateView
          icon="⚠️"
          title={
            activeTab === 'my'
              ? '내 그룹을 불러오지 못했어요'
              : '공개 그룹을 불러오지 못했어요'
          }
          description={activeError}
          actionLabel="다시 시도"
          onAction={loadData}
          style={styles.stateView}
        />
      );
    }

    if (activeTab === 'my') {
      return (
        <StateView
          icon="👥"
          title="참여 중인 그룹이 없어요"
          description="새 여행 그룹을 만들거나 공개 그룹을 둘러보고 동행자와 대화를 시작해보세요."
          actionLabel="새 그룹 만들기"
          onAction={handleCreateGroup}
          secondaryActionLabel="공개 그룹 둘러보기"
          onSecondaryAction={() => setActiveTab('public')}
          style={styles.stateView}
        />
      );
    }

    if (debouncedQuery.length > 0) {
      return (
        <StateView
          icon="🔍"
          title="검색 결과가 없어요"
          description={`'${debouncedQuery}'에 해당하는 공개 그룹을 찾지 못했어요.`}
          actionLabel="검색 초기화"
          onAction={handleClearSearch}
          secondaryActionLabel="새 그룹 만들기"
          onSecondaryAction={handleCreateGroup}
          style={styles.stateView}
        />
      );
    }

    return (
      <StateView
        icon="🌍"
        title="참여할 수 있는 공개 그룹이 없어요"
        description="직접 새 여행 그룹을 만들어 동행자를 모집해보세요."
        actionLabel="새 그룹 만들기"
        onAction={handleCreateGroup}
        style={styles.stateView}
      />
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + 12,
            backgroundColor: colors.surface,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>그룹 채팅</Text>
        <TouchableOpacity
          onPress={handleCreateGroup}
          accessibilityRole="button"
          accessibilityLabel="새 그룹 만들기"
          hitSlop={layout.hitSlop}
          activeOpacity={0.8}
          style={[
            styles.addButton,
            {
              backgroundColor: colors.primary,
              minWidth: layout.minTouchSize,
              minHeight: layout.minTouchSize,
            },
          ]}
        >
          <Text style={[styles.addButtonText, { color: colors.onPrimary }]}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Segmented Tabs */}
      <View
        style={[
          styles.tabsWrapper,
          { backgroundColor: colors.surface, borderBottomColor: colors.border },
        ]}
      >
        <View
          accessibilityRole="tablist"
          style={[
            styles.segmentedContainer,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              borderRadius: radii.md,
            },
          ]}
        >
          <TouchableOpacity
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'my' }}
            accessibilityLabel={`내 그룹 ${myGroups.length}개`}
            style={[
              styles.segmentTab,
              { borderRadius: radii.sm },
              activeTab === 'my' && {
                backgroundColor: colors.primary,
              },
            ]}
            onPress={() => setActiveTab('my')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentTabText,
                { color: activeTab === 'my' ? colors.onPrimary : colors.textSecondary },
              ]}
            >
              내 그룹
            </Text>
            <View
              style={[
                styles.countPill,
                {
                  backgroundColor:
                    activeTab === 'my' ? 'rgba(255, 255, 255, 0.22)' : colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.countPillText,
                  { color: activeTab === 'my' ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {myGroups.length}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'public' }}
            accessibilityLabel={`그룹 찾기 ${publicGroups.length}개`}
            style={[
              styles.segmentTab,
              { borderRadius: radii.sm },
              activeTab === 'public' && {
                backgroundColor: colors.primary,
              },
            ]}
            onPress={() => setActiveTab('public')}
            activeOpacity={0.85}
          >
            <Text
              style={[
                styles.segmentTabText,
                { color: activeTab === 'public' ? colors.onPrimary : colors.textSecondary },
              ]}
            >
              그룹 찾기
            </Text>
            <View
              style={[
                styles.countPill,
                {
                  backgroundColor:
                    activeTab === 'public' ? 'rgba(255, 255, 255, 0.22)' : colors.surface,
                },
              ]}
            >
              <Text
                style={[
                  styles.countPillText,
                  { color: activeTab === 'public' ? colors.onPrimary : colors.textPrimary },
                ]}
              >
                {publicGroups.length}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search (for public tab) */}
      {activeTab === 'public' && (
        <View
          style={[
            styles.searchContainer,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <View
            style={[
              styles.searchInputRow,
              {
                backgroundColor: colors.inputBg,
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
              placeholder="공개 그룹 이름이나 주제로 검색"
              placeholderTextColor={colors.placeholder}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setIsSearchFocused(false)}
              returnKeyType="search"
              autoCorrect={false}
              accessibilityLabel="공개 그룹 검색"
            />
            {isSearchingPublic && (
              <ActivityIndicator
                size="small"
                color={colors.primary}
                style={styles.searchSpinner}
              />
            )}
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={handleClearSearch}
                accessibilityRole="button"
                accessibilityLabel="검색어 지우기"
                hitSlop={layout.hitSlop}
                style={styles.clearButton}
              >
                <Text style={[styles.clearButtonText, { color: colors.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {/* Group List */}
      {isLoading ? (
        <ListSkeleton count={5} />
      ) : (
        <FlatList
          data={activeError ? [] : activeData}
          renderItem={renderGroupItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={[
            styles.listContainer,
            (activeError || activeData.length === 0) && styles.emptyListContainer,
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 28,
  },
  tabsWrapper: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  segmentedContainer: {
    flexDirection: 'row',
    padding: 4,
    borderWidth: 1,
    gap: 4,
  },
  segmentTab: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    gap: 6,
  },
  segmentTabText: {
    fontSize: 15,
    fontWeight: '700',
  },
  countPill: {
    minWidth: 24,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 48,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 10,
  },
  searchSpinner: {
    marginRight: 6,
  },
  clearButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearButtonText: {
    fontSize: 16,
    fontWeight: '700',
  },
  listContainer: {
    padding: 16,
    paddingBottom: 28,
  },
  emptyListContainer: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  stateView: {
    marginVertical: 12,
  },
  groupItem: {
    flexDirection: 'row',
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
  },
  groupImageContainer: {
    position: 'relative',
    alignSelf: 'center',
  },
  groupImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  groupImagePlaceholder: {
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupImageText: {
    fontSize: 22,
    fontWeight: '800',
  },
  unreadBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    borderWidth: 2,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  groupInfo: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'center',
  },
  groupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  lastMessageTime: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 8,
  },
  lastMessage: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  groupDescription: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  groupMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
});

export default GroupsScreen;
