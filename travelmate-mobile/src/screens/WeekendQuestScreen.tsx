/**
 * Weekend AI Play Quest Screen for Doorimate Mobile
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/AppNavigator';
import {
  questService,
  QuestCompanion,
  QuestOption,
  QuestTheme,
  QuestTransport,
} from '../services/questService';
import { useTheme } from '../contexts/ThemeContext';
import { ThemePalette, fonts, radii, rarityColorFor, spacing, type } from '../theme';
import Icon from '../components/icons/Icon';

type WeekendQuestNavigationProp = NativeStackNavigationProp<
  RootStackParamList,
  'WeekendQuest'
>;

interface Props {
  navigation: WeekendQuestNavigationProp;
}

const REGIONS = ['경기광주·남한산성', '전체'];

const COMPANIONS: { value: QuestCompanion; label: string }[] = [
  { value: 'SOLO', label: '혼자' },
  { value: 'COUPLE', label: '연인' },
  { value: 'FAMILY', label: '아이·가족' },
  { value: 'FRIENDS', label: '친구' },
];

const TRANSPORTS: { value: QuestTransport; label: string }[] = [
  { value: 'CAR', label: '자차' },
  { value: 'TRANSIT', label: '대중교통' },
  { value: 'WALK', label: '도보' },
];

const THEMES: { value: QuestTheme; label: string }[] = [
  { value: 'ANY', label: 'AI 전체' },
  { value: 'HEALING', label: '힐링' },
  { value: 'CULTURE', label: '역사·문화' },
  { value: 'FOOD', label: '맛집·카페' },
  { value: 'ADVENTURE', label: '숨은 명소' },
];

const HOURS = [2, 4, 6];

const RARITY_LABELS: Record<string, string> = {
  LEGENDARY: '레전더리',
  EPIC: '에픽',
  RARE: '레어',
  COMMON: '일반',
};

const ACTIVE_QUEST_KEY = '@doorimate:activeQuestId';

const WeekendQuestScreen: React.FC<Props> = ({ navigation }) => {
  const { palette } = useTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [region, setRegion] = useState('경기광주·남한산성');
  const [companion, setCompanion] = useState<QuestCompanion>('SOLO');
  const [transport, setTransport] = useState<QuestTransport>('CAR');
  const [availableHours, setAvailableHours] = useState<number>(4);
  const [theme, setTheme] = useState<QuestTheme>('ANY');
  const [quests, setQuests] = useState<QuestOption[]>([]);
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    AsyncStorage.getItem(ACTIVE_QUEST_KEY)
      .then(saved => {
        if (saved) setActiveQuestId(saved);
      })
      .catch(() => {});
  }, []);

  const handleToggleChallenge = async (questId: string) => {
    const next = activeQuestId === questId ? null : questId;
    setActiveQuestId(next);
    try {
      if (next) {
        await AsyncStorage.setItem(ACTIVE_QUEST_KEY, next);
      } else {
        await AsyncStorage.removeItem(ACTIVE_QUEST_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const handleOpenDirections = async (name: string, latitude: number, longitude: number) => {
    const kakaoWebUrl = `https://map.kakao.com/link/to/${encodeURIComponent(name)},${latitude},${longitude}`;
    try {
      await Linking.openURL(kakaoWebUrl);
    } catch {
      Alert.alert('안내', '지도 앱을 열 수 없습니다.');
    }
  };

  const handleShareQuest = async (quest: QuestOption, completedCount: number) => {
    const stopNames = quest.stops.map(s => s.name).join(' → ');
    try {
      await Share.share({
        title: quest.title,
        message: `[두리메이트 주말 퀘스트] ${quest.title}\n달성: ${completedCount}/${quest.stops.length} 스팟 (${stopNames})\nhttps://doorimate.co.kr/quests`,
      });
    } catch {
      // ignore share cancel
    }
  };

  const loadQuests = useCallback(async () => {
    setError('');
    try {
      const response = await questService.generateWeekendQuests({
        region,
        companion,
        transport,
        availableHours,
        theme,
      });
      setQuests(response.quests || []);
    } catch (err: any) {
      setError(err?.message || '주말 퀘스트를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [region, companion, transport, availableHours, theme]);

  useEffect(() => {
    setLoading(true);
    void loadQuests();
  }, [loadQuests]);

  // 장소 상세에서 GPS 방문 인증 후 돌아오면 진행률과 수집 배지를 자동으로 갱신
  useFocusEffect(
    useCallback(() => {
      if (!loading) {
        void loadQuests();
      }
    }, [loading, loadQuests])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadQuests();
  }, [loadQuests]);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Hero */}
      <View style={styles.heroCard}>
        <Text style={styles.heroEyebrow}>직접 가서 노는 AI 퀘스트</Text>
        <Text style={styles.heroTitle}>이번 주말 뭐 하고 놀지?</Text>
        <Text style={styles.heroDesc}>
          검증된 실제 플레이 스팟만으로 동선과 현장 미션을 짜드립니다. 도착 후 GPS 인증을 마치면
          배지와 진짜 방문자 기록이 쌓입니다.
        </Text>
      </View>

      {/* Filters */}
      <View style={styles.filterCard}>
        <Text style={styles.filterLabel}>권역</Text>
        <View style={styles.chipRow}>
          {REGIONS.map(item => (
            <TouchableOpacity
              key={item}
              style={[styles.chip, region === item && styles.chipActive]}
              onPress={() => setRegion(item)}
            >
              <Text style={[styles.chipText, region === item && styles.chipTextActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.filterLabel}>누구와 노나요?</Text>
        <View style={styles.chipRow}>
          {COMPANIONS.map(item => (
            <TouchableOpacity
              key={item.value}
              style={[styles.chip, companion === item.value && styles.chipActive]}
              onPress={() => setCompanion(item.value)}
            >
              <Text style={[styles.chipText, companion === item.value && styles.chipTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.filterLabel}>이동 수단 · 시간</Text>
        <View style={styles.chipRow}>
          {TRANSPORTS.map(item => (
            <TouchableOpacity
              key={item.value}
              style={[styles.chip, transport === item.value && styles.chipActive]}
              onPress={() => setTransport(item.value)}
            >
              <Text style={[styles.chipText, transport === item.value && styles.chipTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
          {HOURS.map(hours => (
            <TouchableOpacity
              key={hours}
              style={[styles.chip, availableHours === hours && styles.chipActive]}
              onPress={() => setAvailableHours(hours)}
            >
              <Text style={[styles.chipText, availableHours === hours && styles.chipTextActive]}>
                {hours}시간
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.filterLabel}>놀이 테마</Text>
        <View style={styles.chipRow}>
          {THEMES.map(item => (
            <TouchableOpacity
              key={item.value}
              style={[styles.chip, theme === item.value && styles.chipActive]}
              onPress={() => setTheme(item.value)}
            >
              <Text style={[styles.chipText, theme === item.value && styles.chipTextActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Quest Results */}
      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={palette.primary} />
          <Text style={styles.centerText}>검증된 플레이 스팟으로 퀘스트를 짜고 있어요...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerBox}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => void loadQuests()}>
            <Text style={styles.retryButtonText}>다시 시도</Text>
          </TouchableOpacity>
        </View>
      ) : quests.length === 0 ? (
        <View style={styles.centerBox}>
          <Text style={styles.centerText}>조건에 맞는 플레이 스팟을 준비 중입니다.</Text>
        </View>
      ) : (
        quests.map((quest, idx) => {
          const isActive = activeQuestId === quest.id;
          const completedCount = quest.stops.filter(s => s.alreadyCollected).length;
          const totalStops = quest.stops.length;
          const progressPct = totalStops > 0 ? Math.round((completedCount / totalStops) * 100) : 0;
          const isCompleted = totalStops > 0 && completedCount === totalStops;
          return (
          <View key={quest.id} style={styles.questCard}>
            <View style={styles.questHeader}>
              <View style={styles.questBadgesRow}>
                <View style={styles.questIndexBadge}>
                  <Text style={styles.questIndexText}>퀘스트 {idx + 1}</Text>
                </View>
                {quest.constraintChecksPassed && (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedBadgeText}>실제 DB 검증</Text>
                  </View>
                )}
                {isActive && (
                  <View style={styles.verifiedBadge}>
                    <Text style={styles.verifiedBadgeText}>
                      {isCompleted ? '완주!' : `도전 중 ${completedCount}/${totalStops}`}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={styles.questTitle}>{quest.title}</Text>
              <Text style={styles.questSubtitle}>{quest.subtitle}</Text>

              {isActive && (
                <View style={styles.progressWrap}>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
                  </View>
                  <Text style={styles.progressLabel}>
                    {isCompleted
                      ? '모든 스팟 방문 인증을 완료했어요!'
                      : `진행률 ${completedCount}/${totalStops} (${progressPct}%)`}
                  </Text>
                </View>
              )}

              <View style={styles.questActionsRow}>
                <TouchableOpacity
                  style={[styles.challengeButton, styles.questActionPrimary, isActive && styles.challengeButtonActive]}
                  onPress={() => void handleToggleChallenge(quest.id)}
                >
                  <Text
                    style={[
                      styles.challengeButtonText,
                      isActive && styles.challengeButtonTextActive,
                    ]}
                  >
                    {isActive ? '도전 중 (취소하려면 탭)' : '이 퀘스트 도전하기'}
                  </Text>
                </TouchableOpacity>
                {isCompleted && (
                  <TouchableOpacity
                    style={styles.shareQuestButton}
                    onPress={() => void handleShareQuest(quest, completedCount)}
                  >
                    <Text style={styles.shareQuestButtonText}>완주 공유</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {quest.stops.map(stop => {
              const rarityColor = rarityColorFor(palette, stop.rarity);
              return (
                <TouchableOpacity
                  key={`${quest.id}-${stop.locationId}`}
                  style={styles.stopCard}
                  onPress={() =>
                    navigation.navigate('LocationDetail', { locationId: stop.locationId })
                  }
                  activeOpacity={0.75}
                >
                  <View style={styles.stopOrderBadge}>
                    <Text style={styles.stopOrderText}>
                      {stop.alreadyCollected ? '✓' : stop.order}
                    </Text>
                  </View>
                  <View style={styles.stopBody}>
                    <View style={styles.stopTopRow}>
                      <Text style={styles.stopName} numberOfLines={1}>
                        {stop.name}
                      </Text>
                      <View style={[styles.rarityPill, { backgroundColor: rarityColor }]}>
                        <Text style={styles.rarityPillText}>
                          {RARITY_LABELS[stop.rarity] || stop.rarity}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.missionText}>미션: {stop.missionPrompt}</Text>
                    <View style={styles.stopFooterRow}>
                      <Text style={styles.stopMeta}>
                        {stop.travelMinutesFromPrevious > 0
                          ? `이동 약 ${stop.travelMinutesFromPrevious}분 · `
                          : ''}
                        체류 {stop.estimatedStayMinutes}분 · +{stop.pointReward}P
                      </Text>
                      <TouchableOpacity
                        style={styles.directionsPill}
                        onPress={() =>
                          void handleOpenDirections(stop.name, stop.latitude, stop.longitude)
                        }
                      >
                        <Text style={styles.directionsPillText}>길찾기</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                  <Icon name="right" size={16} color={palette.textMuted} />
                </TouchableOpacity>
              );
            })}
          </View>
          );
        })
      )}
    </ScrollView>
  );
};

const createStyles = (palette: ThemePalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.surface,
    },
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.lg,
    },
    heroCard: {
      backgroundColor: palette.ink,
      borderRadius: radii.card,
      padding: spacing.xl,
    },
    heroEyebrow: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.primaryDark,
      marginBottom: 6,
    },
    heroTitle: {
      ...type.title,
      color: palette.white,
      marginBottom: 8,
    },
    heroDesc: {
      ...type.bodySmall,
      color: palette.hairline,
      lineHeight: 20,
    },
    filterCard: {
      backgroundColor: palette.background,
      borderRadius: radii.card,
      padding: spacing.lg,
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: palette.hairline,
    },
    filterLabel: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.textSecondary,
      marginTop: 4,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: radii.chip,
      backgroundColor: palette.surface,
    },
    chipActive: {
      backgroundColor: palette.primary,
    },
    chipText: {
      ...type.caption,
      fontFamily: fonts.semibold,
      color: palette.ink,
    },
    chipTextActive: {
      color: palette.onPrimary,
    },
    centerBox: {
      paddingVertical: 40,
      alignItems: 'center',
      gap: 12,
    },
    centerText: {
      ...type.bodySmall,
      color: palette.textSecondary,
    },
    errorText: {
      ...type.bodySmall,
      color: palette.error,
      textAlign: 'center',
    },
    retryButton: {
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: radii.button,
      backgroundColor: palette.primary,
    },
    retryButtonText: {
      ...type.button,
      color: palette.onPrimary,
    },
    questCard: {
      backgroundColor: palette.background,
      borderRadius: radii.card,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: palette.hairline,
      gap: spacing.md,
    },
    questHeader: {
      gap: 4,
    },
    questBadgesRow: {
      flexDirection: 'row',
      gap: 6,
      marginBottom: 4,
    },
    questIndexBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: palette.primarySoft,
    },
    questIndexText: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.primary,
    },
    verifiedBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: palette.tintIndigo,
    },
    verifiedBadgeText: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.primary,
    },
    questTitle: {
      ...type.heading,
      color: palette.ink,
    },
    questSubtitle: {
      ...type.caption,
      color: palette.textSecondary,
    },
    stopCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: palette.surface,
      borderRadius: 14,
      padding: spacing.md,
    },
    stopOrderBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: palette.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stopOrderText: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.onPrimary,
    },
    stopBody: {
      flex: 1,
      gap: 4,
    },
    stopTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    stopName: {
      ...type.cardTitle,
      color: palette.ink,
      flexShrink: 1,
    },
    rarityPill: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 5,
    },
    rarityPillText: {
      fontSize: 10,
      fontFamily: fonts.bold,
      color: '#FFFFFF',
    },
    missionText: {
      ...type.caption,
      color: palette.primary,
      fontFamily: fonts.semibold,
    },
    stopMeta: {
      ...type.caption,
      color: palette.textMuted,
      flexShrink: 1,
    },
    stopFooterRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      marginTop: 2,
    },
    directionsPill: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: radii.chip,
      backgroundColor: palette.primarySoft,
    },
    directionsPillText: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.primary,
    },
    progressWrap: {
      marginTop: 8,
      gap: 4,
    },
    progressTrack: {
      height: 8,
      borderRadius: 4,
      backgroundColor: palette.surfaceAlt,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: palette.primary,
      borderRadius: 4,
    },
    progressLabel: {
      ...type.caption,
      fontFamily: fonts.bold,
      color: palette.primary,
    },
    challengeButton: {
      marginTop: 10,
      paddingVertical: 10,
      borderRadius: radii.button,
      backgroundColor: palette.primary,
      alignItems: 'center',
    },
    challengeButtonActive: {
      backgroundColor: palette.surfaceAlt,
    },
    challengeButtonText: {
      ...type.bodySmall,
      fontFamily: fonts.bold,
      color: palette.onPrimary,
    },
    challengeButtonTextActive: {
      color: palette.ink,
    },
    questActionsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
    },
    questActionPrimary: {
      flex: 1,
      marginTop: 0,
    },
    shareQuestButton: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: radii.button,
      backgroundColor: palette.primarySoft,
      alignItems: 'center',
    },
    shareQuestButtonText: {
      ...type.bodySmall,
      fontFamily: fonts.bold,
      color: palette.primary,
    },
  });

export default WeekendQuestScreen;
